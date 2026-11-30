import type { DemoData, BankSettlement, BankCredit } from "./types";
import { applyDemoFinance, cents, linkedPaymentIds } from "./payment-batches";
import { reconciliationSummary } from "./reconciliation-review";
export type SettlementAction =
  | {
      type: "RELEASE_PARTIAL_SETTLEMENT";
      targetKey: string;
      reviewer: "ACCOUNTANT" | "PRESIDENT";
      note: string;
    }
  | {
      type: "PROPOSE_SETTLEMENT";
      id: string;
      targetKey: string;
      creditIds: string[];
      charge: number;
      reason: string;
      evidenceName: string;
      evidenceDataUrl: string;
    }
  | {
      type: "REVIEW_SETTLEMENT";
      id: string;
      decision: "APPROVE" | "REJECT";
      reviewer: "ACCOUNTANT" | "PRESIDENT";
      note: string;
    };
export function settlementTarget(data: DemoData, key: string) {
  const batch = key.startsWith("batch:")
    ? (data.paymentBatches ?? []).find((b) => b.id === key.slice(6))
    : undefined;
  const payment = key.startsWith("payment:")
    ? data.payments.find((p) => p.id === key.slice(8) && !p.batchId)
    : undefined;
  if (!batch && !payment)
    throw new Error("Choose an existing standalone receipt or payment batch.");
  const payments = batch
    ? batch.paymentIds.map((id) => data.payments.find((p) => p.id === id))
    : [payment];
  if (!payments.length || payments.some((p) => !p))
    throw new Error("A target receipt is missing.");
  const rows = payments as NonNullable<typeof payment>[];
  return {
    batch,
    payment,
    paymentIds: rows.map((p) => p.id),
    amount: batch?.amount ?? payment!.amount,
    date: batch?.date ?? payment!.paidAt,
    reference: batch?.reference ?? payment!.reference,
    rows,
  };
}
export function settlementProgress(data: DemoData, key: string) {
  const target = settlementTarget(data, key),
    records = (data.bankSettlements ?? []).filter(
      (s) => s.targetKey === key && s.status === "APPROVED",
    );
  const creditIds = records.flatMap((s) => s.creditIds),
    credits = creditIds.map((id) => data.bankCredits.find((c) => c.id === id));
  const bank = credits.reduce((sum, c) => sum + cents(c?.amount ?? 0), 0),
    charges = records.reduce((sum, s) => sum + cents(s.charge), 0),
    remaining = cents(target.amount) - bank - charges;
  return {
    ...target,
    records,
    creditIds,
    bank: bank / 100,
    charges: charges / 100,
    remaining: remaining / 100,
    complete: records.length > 0 && remaining === 0,
  };
}
export function settlementReserved(data: DemoData, id: string) {
  return (data.bankSettlements ?? []).some(
    (s) =>
      (s.status === "PENDING_REVIEW" || s.status === "APPROVED") &&
      s.creditIds.includes(id),
  );
}
export function settlementPaymentReserved(data: DemoData, id: string) {
  return (data.bankSettlements ?? []).some(
    (s) =>
      (s.status === "PENDING_REVIEW" || s.status === "APPROVED") &&
      (() => {
        try {
          return settlementTarget(data, s.targetKey).paymentIds.includes(id);
        } catch {
          return true;
        }
      })(),
  );
}
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const source = (data: DemoData, excludeId?: string) =>
  reconciliationSummary(
    {
      ...data,
      bankSettlements: (data.bankSettlements ?? []).filter(
        (s) => s.id !== excludeId,
      ),
    },
    "1900-01-01",
    "9999-12-31",
  ).snapshot;
export function applySettlement(
  data: DemoData,
  action: SettlementAction,
  now = new Date().toISOString(),
): DemoData {
  const records = data.bankSettlements ?? [];
  if (action.type === "RELEASE_PARTIAL_SETTLEMENT") {
    const progress = settlementProgress(data, action.targetKey);
    if (progress.complete || !progress.records.length)
      throw new Error(
        "Only an incomplete approved settlement can be released. Use the correction workflow for completed settlements.",
      );
    if (
      records.some(
        (s) =>
          s.targetKey === action.targetKey && s.status === "PENDING_REVIEW",
      )
    )
      throw new Error("Reject or review the pending proposal before release.");
    if (
      !["ACCOUNTANT", "PRESIDENT"].includes(action.reviewer) ||
      action.note.trim().length < 10 ||
      action.note.length > 1500
    )
      throw new Error(
        "Choose an independent reviewer and enter a release reason of 10–1,500 characters.",
      );
    return {
      ...data,
      bankSettlements: records.map((s) =>
        s.targetKey === action.targetKey && s.status === "APPROVED"
          ? {
              ...s,
              status: "REVERSED" as const,
              releasedAt: now,
              releasedBy: action.reviewer,
              releaseNote: action.note.trim(),
            }
          : s,
      ),
      bankCredits: data.bankCredits.map((c) =>
        progress.creditIds.includes(c.id)
          ? {
              ...c,
              status: "UNMATCHED" as const,
              settlementKey: undefined,
              matchedBatchId: undefined,
              matchedPaymentIds: [],
              matchedPaymentId: null,
              matchedReceiptNumber: null,
              note: `${c.note ?? ""}\nPartial reservation released by ${action.reviewer}: ${action.note.trim()}`,
            }
          : c,
      ),
    };
  }

  if (action.type === "PROPOSE_SETTLEMENT") {
    if (!action.id || records.some((s) => s.id === action.id))
      throw new Error("This settlement proposal already exists.");
    const progress = settlementProgress(data, action.targetKey);
    if (progress.complete || progress.remaining <= 0)
      throw new Error("This target is already fully reconciled.");
    if (
      progress.batch?.status !== "PENDING_REVIEW" &&
      (!progress.payment || progress.payment.status !== "CONFIRMED")
    )
      throw new Error(
        "Choose a pending batch or a confirmed standalone receipt.",
      );
    if (
      progress.rows.some((p) =>
        data.bankCredits.some((c) => linkedPaymentIds(c).includes(p.id)),
      )
    )
      throw new Error(
        "A receipt is already bank-linked. Use the correction workflow before rematching.",
      );
    if (
      records.some(
        (s) =>
          s.targetKey === action.targetKey && s.status === "PENDING_REVIEW",
      )
    )
      throw new Error("Review the existing proposal for this target first.");
    if (
      (data.financeCorrections ?? []).some(
        (r) =>
          r.status === "PENDING_REVIEW" &&
          r.paymentIds.some((id) => progress.paymentIds.includes(id)),
      )
    )
      throw new Error("Resolve the pending correction first.");
    if (
      !action.creditIds.length ||
      new Set(action.creditIds).size !== action.creditIds.length
    )
      throw new Error("Select distinct unused bank credits.");
    if (
      !Number.isFinite(action.charge) ||
      action.charge < 0 ||
      Math.abs(action.charge * 100 - cents(action.charge)) > 0.00001
    )
      throw new Error(
        "Enter a non-negative charge with at most two decimal places.",
      );
    const credits = action.creditIds.map((id) =>
      data.bankCredits.find((c) => c.id === id),
    );
    if (
      credits.some(
        (c) =>
          !c ||
          !Number.isFinite(c.amount) ||
          Math.abs(c.amount * 100 - cents(c.amount)) > 0.00001 ||
          c.amount <= 0 ||
          !validDate(c.date) ||
          c.status !== "UNMATCHED" ||
          c.matchedBatchId ||
          c.settlementKey ||
          linkedPaymentIds(c).length ||
          settlementReserved(data, c.id) ||
          c.date < progress.date ||
          c.date > now.slice(0, 10),
      )
    )
      throw new Error(
        "Choose unused unmatched positive credits dated on or after the transfer/deposit, not in the future.",
      );
    if (
      credits.reduce((sum, c) => sum + cents(c!.amount), 0) +
        cents(action.charge) >
      cents(progress.remaining)
    )
      throw new Error(
        "Credits plus charge exceed the unresolved target balance. Split credits across different targets are not supported.",
      );
    if (action.reason.trim().length < 10 || action.reason.length > 1500)
      throw new Error(
        "Explain the split references and any bank charge (10–1,500 characters).",
      );
    if (
      !action.evidenceName ||
      !/^data:(application\/pdf|image\/(png|jpeg));base64,/.test(
        action.evidenceDataUrl,
      ) ||
      action.evidenceDataUrl.length > 500000
    )
      throw new Error("Attach sample PDF/JPEG/PNG evidence up to 350 KB.");
    const proposal: BankSettlement = {
      id: action.id,
      targetKey: action.targetKey,
      creditIds: [...action.creditIds],
      charge: action.charge,
      reason: action.reason.trim(),
      evidenceName: action.evidenceName,
      evidenceDataUrl: action.evidenceDataUrl,
      createdAt: now,
      createdBy: "BURSAR",
      status: "PENDING_REVIEW",
      sourceSnapshot: source(data),
    };
    return { ...data, bankSettlements: [proposal, ...records] };
  }
  const proposal = records.find((s) => s.id === action.id);
  if (!proposal || proposal.status !== "PENDING_REVIEW")
    throw new Error("This proposal is missing or already reviewed.");
  if (!["ACCOUNTANT", "PRESIDENT"].includes(action.reviewer))
    throw new Error("Choose an independent demonstration reviewer.");
  if (
    !["APPROVE", "REJECT"].includes(action.decision) ||
    action.note.trim().length < 10 ||
    action.note.length > 1500
  )
    throw new Error(
      "Choose a decision and enter a review note of 10–1,500 characters.",
    );
  const updated = {
    ...proposal,
    status:
      action.decision === "APPROVE"
        ? ("APPROVED" as const)
        : ("REJECTED" as const),
    reviewedAt: now,
    reviewedBy: action.reviewer,
    reviewNote: action.note.trim(),
  };
  const base = {
    ...data,
    bankSettlements: records.map((s) => (s.id === proposal.id ? updated : s)),
  };
  if (action.decision === "REJECT") return base;
  if (source(data, proposal.id) !== proposal.sourceSnapshot)
    throw new Error(
      "Financial records changed. Reject this stale proposal and prepare a new one.",
    );
  const progress = settlementProgress(base, proposal.targetKey);
  if (
    progress.remaining < 0 ||
    new Set(progress.creditIds).size !== progress.creditIds.length
  )
    throw new Error(
      "Settlement records are inconsistent. Resolve the discrepancy before approval.",
    );
  const creditSet = new Set(progress.creditIds);
  let next = base;
  if (progress.complete && progress.batch) {
    // Reuse all existing household/balance/status checks against one ephemeral
    // aggregate. This is validation only: no synthetic bank credit is persisted.
    const virtual: BankCredit = {
      ...data.bankCredits.find((c) => creditSet.has(c.id))!,
      id: `virtual-${proposal.id}`,
      amount: progress.amount,
      date: progress.date,
      reference: progress.reference,
      status: "UNMATCHED",
      matchedPaymentIds: [],
      matchedPaymentId: null,
      matchedBatchId: undefined,
      settlementKey: undefined,
    };
    const checked = applyDemoFinance(
      {
        ...base,
        bankSettlements: [],
        bankCredits: [
          virtual,
          ...data.bankCredits.filter((c) => !creditSet.has(c.id)),
        ],
      },
      {
        type: "REVIEW_BATCH",
        id: progress.batch.id,
        decision: "CONFIRM",
        creditId: virtual.id,
        reviewer: action.reviewer,
        note: action.note,
      },
      now,
    );
    next = {
      ...base,
      payments: checked.payments,
      paymentBatches: checked.paymentBatches.map((b) =>
        b.id === progress.batch!.id
          ? { ...b, matchedBankCreditId: progress.creditIds[0] }
          : b,
      ),
    };
  }
  return {
    ...next,
    bankCredits: data.bankCredits.map((c) =>
      creditSet.has(c.id)
        ? {
            ...c,
            status: progress.complete
              ? ("MATCHED" as const)
              : ("PART_MATCHED" as const),
            settlementKey: proposal.targetKey,
            matchedPaymentIds: progress.complete ? progress.paymentIds : [],
            matchedPaymentId: progress.complete ? progress.paymentIds[0] : null,
            matchedBatchId: progress.batch?.id,
            matchedReceiptNumber:
              progress.complete && progress.payment
                ? progress.payment.receiptNumber
                : null,
            channel:
              progress.batch?.kind === "CASH_DEPOSIT"
                ? "CASH_DEPOSIT"
                : c.channel,
            note: `${c.note ?? ""}\nReviewed split/charge settlement ${proposal.targetKey}; proposal ${proposal.id}.`,
          }
        : c,
    ),
  };
}

/** Validate the complete group, not each gross receipt against each net credit. */
export function validCompletedSettlement(data: DemoData, key: string) {
  try {
    const p = settlementProgress(data, key);
    return (
      p.complete &&
      p.rows.every((row) => row.status === "CONFIRMED") &&
      new Set(p.creditIds).size === p.creditIds.length &&
      p.records.every((r) => Number.isFinite(r.charge) && r.charge >= 0) &&
      p.creditIds.every((id) => {
        const c = data.bankCredits.find((c) => c.id === id);
        return (
          c &&
          c.status === "MATCHED" &&
          c.settlementKey === key &&
          c.date >= p.date &&
          linkedPaymentIds(c).length === p.paymentIds.length &&
          p.paymentIds.every((id) => linkedPaymentIds(c).includes(id))
        );
      }) &&
      data.bankCredits
        .filter((c) =>
          linkedPaymentIds(c).some((id) => p.paymentIds.includes(id)),
        )
        .every((c) => p.creditIds.includes(c.id))
    );
  } catch {
    return false;
  }
}
