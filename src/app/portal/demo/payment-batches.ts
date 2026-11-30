import { applySettlement, settlementPaymentReserved, settlementReserved, type SettlementAction } from "./bank-settlements";
import { applyCorrection, type CorrectionAction } from "./finance-corrections";
import { recordReconciliationReview } from "./reconciliation-review";
import type { BankCredit, DemoData, DemoPaymentBatch, Payment } from "./types";
import { familyInvoices, invoiceOutstanding } from "./family";

export const cents = (amount: number) => Math.round(amount * 100);
const validMoney = (amount: number) =>
  Number.isFinite(amount) &&
  amount > 0 &&
  amount <= 100000000 &&
  Math.abs(amount * 100 - cents(amount)) < 0.00001;
const ref = (value: string) => value.trim().toUpperCase();
export function linkedPaymentIds(credit: BankCredit) {
  return [
    ...new Set([
      ...(credit.matchedPaymentIds ?? []),
      ...(credit.matchedPaymentId ? [credit.matchedPaymentId] : []),
    ]),
  ];
}
export function paymentLinked(data: DemoData, id: string) {
  return data.bankCredits.some((c) => linkedPaymentIds(c).includes(id));
}
export function cashAvailable(data: DemoData) {
  return data.payments.filter(
    (p) =>
      p.status === "CONFIRMED" &&
      p.method === "CASH_BURSARY" &&
      !(data.financeCorrections ?? []).some(r => r.status === 'PENDING_REVIEW' && r.paymentIds.includes(p.id)) &&
      !settlementPaymentReserved(data, p.id) &&
      !paymentLinked(data, p.id) &&
      !(data.paymentBatches ?? []).some(
        (b) => b.status !== "REJECTED" && b.paymentIds.includes(p.id),
      ) &&
      // Do not offer legacy seeded cash hidden behind an old aggregate's first-ID link.
      !data.bankCredits.some(
        (c) =>
          c.id.startsWith("bnk-cash-") &&
          c.status === "MATCHED" &&
          !c.matchedPaymentIds &&
          c.date === p.paidAt &&
          /^pay-\d{4}$/.test(p.id),
      ),
  );
}
export function paymentLocked(data: DemoData, payment: Payment) {
  return (
    settlementPaymentReserved(data, payment.id) ||
    payment.status === 'REVERSED' ||
    (data.financeCorrections ?? []).some(r => r.paymentIds.includes(payment.id)) ||
    Boolean(payment.batchId) ||
    paymentLinked(data, payment.id) ||
    (data.paymentBatches ?? []).some(
      (b) => b.status !== "REJECTED" && b.paymentIds.includes(payment.id),
    )
  );
}
export function batchCandidates(data: DemoData, batch: DemoPaymentBatch) {
  return data.bankCredits.filter(
    (c) =>
      !settlementReserved(data, c.id) &&
      c.amount > 0 &&
      c.status === "UNMATCHED" &&
      !c.matchedBatchId &&
      !linkedPaymentIds(c).length &&
      ref(c.reference) === ref(batch.reference) &&
      cents(c.amount) === cents(batch.amount) &&
      c.date >= batch.date,
  );
}
export function migrateCashLinks(data: DemoData): DemoData {
  let changed = false;
  const bankCredits = data.bankCredits.map((c) => {
    if (
      !c.id.startsWith("bnk-cash-") ||
      c.channel !== "CASH_DEPOSIT" ||
      c.status !== "MATCHED" ||
      c.matchedPaymentIds
    )
      return c;
    const payments = data.payments.filter(
      (p) =>
        /^pay-\d{4}$/.test(p.id) &&
        p.method === "CASH_BURSARY" &&
        p.status === "CONFIRMED" &&
        p.paidAt === c.date,
    );
    if (
      !payments.some((p) => p.id === c.matchedPaymentId) ||
      payments.reduce((s, p) => s + cents(p.amount), 0) !== cents(c.amount)
    )
      return c;
    changed = true;
    return { ...c, matchedPaymentIds: payments.map((p) => p.id) };
  });
  return changed ? { ...data, bankCredits } : data;
}

type Source = {
  id: string;
  reference: string;
  date: string;
  bank: string;
  senderName: string;
  evidenceName: string;
  evidenceDataUrl: string;
};
export type DemoFinanceAction =
  | SettlementAction
  | CorrectionAction
  | ({type: "RECORD_PERIOD_REVIEW"} & Parameters<typeof recordReconciliationReview>[1])
  | ({
      type: "SUBMIT_FAMILY_BATCH";
      guardianId: string;
      amount: number;
      allocations: { invoiceId: string; amount: number }[];
    } & Source)
  | ({ type: "CREATE_CASH_BATCH"; paymentIds: string[] } & Source)
  | {
      type: "REVIEW_BATCH";
      id: string;
      decision: "CONFIRM" | "REJECT";
      creditId?: string;
      note: string;
      reviewer: "BURSAR" | "ACCOUNTANT" | "PRESIDENT";
    };

/** All related arrays change together. Failed validation leaves the input untouched. */
export function applyDemoFinance(
  data: DemoData,
  action: DemoFinanceAction,
  now = new Date().toISOString(),
): DemoData {
  if (action.type === "PROPOSE_SETTLEMENT" || action.type === "REVIEW_SETTLEMENT" || action.type === "RELEASE_PARTIAL_SETTLEMENT") return applySettlement(data, action, now);
  if (action.type === "REQUEST_CORRECTION" || action.type === "REVIEW_CORRECTION") return applyCorrection(data, action, now);
  if (action.type === "RECORD_PERIOD_REVIEW") return recordReconciliationReview(data, action, now);
  const batches = data.paymentBatches ?? [];
  const iso = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  if (action.type === "REVIEW_BATCH") {
    if (!["CONFIRM", "REJECT"].includes(action.decision))
      throw new Error("Choose confirm or reject.");
    const batch = batches.find((b) => b.id === action.id);
    if ((data.bankSettlements ?? []).some(s=>s.targetKey===`batch:${action.id}` && (s.status==='PENDING_REVIEW'||s.status==='APPROVED'))) throw new Error('This batch has split/charge settlement records. Review them in the partial matching workflow; ordinary approval/rejection is blocked.');
    if (!batch || batch.status !== "PENDING_REVIEW")
      throw new Error("This batch is missing or has already been reviewed.");
    if (
      !["BURSAR", "ACCOUNTANT", "PRESIDENT"].includes(action.reviewer) ||
      action.reviewer === batch.createdBy
    )
      throw new Error("Choose a reviewer different from the batch preparer.");
    if (action.note.trim().length < 5 || action.note.length > 1000)
      throw new Error("Enter a review note of 5–1,000 characters.");
    const rows = batch.paymentIds.map((id) =>
      data.payments.find((p) => p.id === id),
    );
    if (
      rows.some((p) => !p) ||
      rows.reduce((s, p) => s + cents(p!.amount), 0) !== cents(batch.amount) ||
      new Set(batch.paymentIds).size !== batch.paymentIds.length
    )
      throw new Error(
        "Batch allocations changed or are missing. Resolve the discrepancy before review.",
      );
    const payments = rows as Payment[];
    if (
      payments.some((p) => !validMoney(p.amount)) ||
      (batch.kind === "FAMILY_TRANSFER" &&
        (new Set(payments.map((p) => p.invoiceId)).size !== payments.length ||
          payments.some(
            (p) =>
              p.method !== "BANK_TRANSFER" ||
              ref(p.reference) !== ref(batch.reference) ||
              p.submittedByGuardianId !== batch.guardianId,
          )))
    )
      throw new Error("Batch source or allocation details no longer agree.");
    if (
      payments.some(
        (p) =>
          p.status !==
            (batch.kind === "FAMILY_TRANSFER"
              ? "PENDING_REVIEW"
              : "CONFIRMED") ||
          (batch.kind === "FAMILY_TRANSFER" && p.batchId !== batch.id),
      )
    )
      throw new Error("Payment status no longer agrees with this batch.");
    if (action.decision === "REJECT") {
      const rejected = {
        ...batch,
        status: "REJECTED" as const,
        reviewedAt: now,
        reviewedBy: action.reviewer,
        reviewNote: action.note.trim(),
        history: [
          ...batch.history,
          {
            at: now,
            action: "REJECTED",
            by: action.reviewer,
            note: action.note.trim(),
          },
        ],
      };
      return {
        ...data,
        paymentBatches: batches.map((b) => (b.id === batch.id ? rejected : b)),
        payments: data.payments.map((p) =>
          batch.kind === "FAMILY_TRANSFER" && batch.paymentIds.includes(p.id)
            ? { ...p, status: "REJECTED" }
            : p,
        ),
      };
    }
    const credit = batchCandidates(data, batch).find(
      (c) => c.id === action.creditId,
    );
    if (!credit)
      throw new Error(
        "Select an unused bank credit with the exact reference and full batch amount, dated on or after the transfer/deposit.",
      );
    if (payments.some((p) => paymentLinked(data, p.id)))
      throw new Error(
        "A receipt in this batch is already linked to another bank credit.",
      );
    if (batch.kind === "FAMILY_TRANSFER") {
      const allowed = familyInvoices(data, batch.guardianId ?? "");
      for (const p of payments) {
        const invoice = allowed.find(
          (i) => i.id === p.invoiceId && i.studentId === p.studentId,
        );
        if (
          !invoice ||
          cents(invoiceOutstanding(invoice, data.payments)) < cents(p.amount)
        )
          throw new Error(
            "A family link or invoice balance changed. Reject this batch and submit corrected allocations.",
          );
      }
    } else if (
      payments.some((p) => p.method !== "CASH_BURSARY" || p.paidAt > batch.date)
    )
      throw new Error(
        "The cash collection records do not agree with the deposit batch.",
      );
    const updated = {
      ...batch,
      status: "CONFIRMED" as const,
      matchedBankCreditId: credit.id,
      reviewedAt: now,
      reviewedBy: action.reviewer,
      reviewNote: action.note.trim(),
      history: [
        ...batch.history,
        {
          at: now,
          action: "CONFIRMED",
          by: action.reviewer,
          note: action.note.trim(),
        },
      ],
    };
    return {
      ...data,
      paymentBatches: batches.map((b) => (b.id === batch.id ? updated : b)),
      payments: data.payments.map((p) =>
        batch.kind === "FAMILY_TRANSFER" && batch.paymentIds.includes(p.id)
          ? {
              ...p,
              status: "CONFIRMED",
              receiptNumber: `UPWA/RCPT/${p.id.toUpperCase()}`,
            }
          : p,
      ),
      bankCredits: data.bankCredits.map((c) =>
        c.id === credit.id
          ? {
              ...c,
              channel:
                batch.kind === "CASH_DEPOSIT" ? "CASH_DEPOSIT" : c.channel,
              status: "MATCHED",
              matchedBatchId: batch.id,
              matchedPaymentIds: [...batch.paymentIds],
              matchedPaymentId: batch.paymentIds[0],
              matchedReceiptNumber: null,
              studentId: null,
              note: `${batch.kind} ${batch.id}: ${batch.paymentIds.length} allocations approved by ${action.reviewer}. ${action.note.trim()}`,
            }
          : c,
      ),
    };
  }
  if (
    !action.id ||
    action.id.length > 100 ||
    batches.some((b) => b.id === action.id)
  )
    throw new Error("This submission already exists.");
  if (
    ref(action.reference).length < 3 ||
    action.reference.length > 160 ||
    batches.some((b) => ref(b.reference) === ref(action.reference)) ||
    data.payments.some((p) => ref(p.reference) === ref(action.reference))
  )
    throw new Error(
      "Use a unique bank/deposit reference (3–160 characters). Check history before resubmitting.",
    );
  if (
    !iso(action.date) ||
    action.date > now.slice(0, 10) ||
    !action.bank.trim() ||
    !action.senderName.trim()
  )
    throw new Error(
      "Enter a valid date, sender/depositor name and bank. Future dates are not allowed.",
    );
  if (
    !action.evidenceName ||
    action.evidenceName.length > 255 ||
    !/^data:(application\/pdf|image\/(jpeg|png));base64,/.test(
      action.evidenceDataUrl,
    ) ||
    action.evidenceDataUrl.length > 500000
  )
    throw new Error(
      "Attach valid sample PDF/JPEG/PNG evidence (up to 350 KB).",
    );
  let newPayments: Payment[] = [],
    paymentIds: string[],
    amount: number;
  if (action.type === "SUBMIT_FAMILY_BATCH") {
    const guardian = data.guardians.find((g) => g.id === action.guardianId);
    if (!guardian) throw new Error("Choose an existing household.");
    if (
      !validMoney(action.amount) ||
      !action.allocations.length ||
      action.allocations.length > 30 ||
      new Set(action.allocations.map((a) => a.invoiceId)).size !==
        action.allocations.length
    )
      throw new Error(
        "Enter unique invoice allocations (up to 30), with a valid transfer total.",
      );
    if (
      action.allocations.some((a) => !validMoney(a.amount)) ||
      action.allocations.reduce((s, a) => s + cents(a.amount), 0) !==
        cents(action.amount)
    )
      throw new Error(
        "Positive invoice allocations must add up exactly to the transfer amount.",
      );
    const allowed = familyInvoices(data, guardian.id);
    newPayments = action.allocations.map((a, index) => {
      const invoice = allowed.find((i) => i.id === a.invoiceId);
      if (!invoice)
        throw new Error("Every allocation must belong to this household.");
      const pending = data.payments
        .filter(
          (p) => p.invoiceId === invoice.id && p.status === "PENDING_REVIEW",
        )
        .reduce((s, p) => s + cents(p.amount), 0);
      if (
        cents(a.amount) >
        cents(invoiceOutstanding(invoice, data.payments)) - pending
      )
        throw new Error(
          "An allocation exceeds the remaining balance after pending submissions. Resolve existing claims or reduce the amount.",
        );
      return {
        id: `${action.id}-allocation-${index + 1}`,
        batchId: action.id,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        amount: a.amount,
        method: "BANK_TRANSFER",
        reference: action.reference.trim(),
        bank: action.bank.trim(),
        status: "PENDING_REVIEW",
        paidAt: action.date,
        recordedBy: `Family: ${guardian.fullName}`,
        receiptNumber: `PENDING-${action.id}-${index + 1}`,
        submittedByGuardianId: guardian.id,
        senderName: action.senderName.trim(),
      };
    });
    paymentIds = newPayments.map((p) => p.id);
    amount = action.amount;
  } else {
    if (
      !action.paymentIds.length ||
      new Set(action.paymentIds).size !== action.paymentIds.length
    )
      throw new Error("Select distinct confirmed cash receipts.");
    const available = cashAvailable(data);
    const selected = action.paymentIds.map((id) =>
      available.find((p) => p.id === id),
    );
    if (selected.some((p) => !p || p.paidAt > action.date))
      throw new Error(
        "Choose available confirmed cash receipts dated on or before the deposit. Receipts cannot be reused.",
      );
    paymentIds = [...action.paymentIds];
    amount = selected.reduce((s, p) => s + cents(p!.amount), 0) / 100;
    if (!validMoney(amount))
      throw new Error("The cash batch total is invalid.");
  }
  const createdBy = action.type === "SUBMIT_FAMILY_BATCH" ? "FAMILY" : "BURSAR";
  const batch: DemoPaymentBatch = {
    id: action.id,
    kind:
      action.type === "SUBMIT_FAMILY_BATCH"
        ? "FAMILY_TRANSFER"
        : "CASH_DEPOSIT",
    guardianId:
      action.type === "SUBMIT_FAMILY_BATCH" ? action.guardianId : undefined,
    paymentIds,
    amount,
    reference: action.reference.trim(),
    date: action.date,
    bank: action.bank.trim(),
    senderName: action.senderName.trim(),
    evidenceName: action.evidenceName,
    evidenceDataUrl: action.evidenceDataUrl,
    status: "PENDING_REVIEW",
    createdAt: now,
    createdBy,
    history: [
      {
        at: now,
        action: "SUBMITTED",
        by: createdBy,
        note: "Submitted for independent demonstration review; not yet matched to a bank credit.",
      },
    ],
  };
  return {
    ...data,
    paymentBatches: [batch, ...batches],
    payments: [...newPayments, ...data.payments],
  };
}
