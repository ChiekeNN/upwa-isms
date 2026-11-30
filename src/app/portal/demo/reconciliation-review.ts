import { validCompletedSettlement } from "./bank-settlements";
import type { DemoData, ReconciliationReview } from "./types";
import { cents, linkedPaymentIds } from "./payment-batches";
const validDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function reconciliationSummary(
  data: DemoData,
  from: string,
  to: string,
) {
  if (!validDate(from) || !validDate(to) || from > to)
    throw new Error("Choose a valid start and end date.");
  const inPeriod = (date: string) => date >= from && date <= to;
  const payments = data.payments.filter((p) => inPeriod(p.paidAt));
  const credits = data.bankCredits.filter((c) => inPeriod(c.date));
  const batches = (data.paymentBatches ?? []).filter((b) => inPeriod(b.date));
  const issues: string[] = [];
  (data.bankSettlements ?? []).filter(s=>s.status==='PENDING_REVIEW').forEach(s=>issues.push(`Pending split/charge proposal: ${s.id}`));
  (data.financeCorrections ?? []).filter(r=>r.status === "PENDING_REVIEW").forEach(r=>issues.push(`Pending correction: ${r.id}`));
  payments
    .filter((p) => p.status === "PENDING_REVIEW")
    .forEach((p) => issues.push(`Pending payment: ${p.reference} (${p.id})`));
  credits
    .filter((c) => c.status !== "MATCHED")
    .forEach((c) =>
      issues.push(`Unresolved bank credit: ${c.reference} (${c.id})`),
    );
  batches
    .filter((b) => b.status === "PENDING_REVIEW")
    .forEach((b) => issues.push(`Pending batch: ${b.reference}`));
  payments
    .filter((p) => !Number.isFinite(p.amount) || p.amount <= 0)
    .forEach((p) => issues.push(`Invalid payment amount: ${p.id}`));
  credits
    .filter((c) => !Number.isFinite(c.amount) || c.amount <= 0)
    .forEach((c) => issues.push(`Invalid bank credit amount: ${c.id}`));
  const confirmed = payments.filter((p) => p.status === "CONFIRMED");
  confirmed.forEach((p) => {
    if (
      !data.invoices.some(
        (i) => i.id === p.invoiceId && i.studentId === p.studentId,
      )
    )
      issues.push(`Receipt has no matching pupil invoice: ${p.receiptNumber}`);
    const links = data.bankCredits.filter((c) =>
      linkedPaymentIds(c).includes(p.id),
    );
    const settlementKey=links[0]?.settlementKey;
    if(settlementKey){
      if(!validCompletedSettlement(data,settlementKey))issues.push(`Incomplete or inconsistent split settlement: ${p.receiptNumber}`);
      if(links.some(c=>c.date>to))issues.push(`Receipt banked after this period: ${p.receiptNumber}`);
      return;
    }
    if (links.length !== 1 || links[0].status !== "MATCHED")
      issues.push(`Receipt needs one confirmed bank link: ${p.receiptNumber}`);
    else if (links[0].date > to)
      issues.push(`Receipt banked after this period: ${p.receiptNumber}`);
  });
  // Check complete linked-credit totals, including receipts from another period.
  const relevantCredits = data.bankCredits.filter(
    (c) =>
      inPeriod(c.date) ||
      linkedPaymentIds(c).some((id) => confirmed.some((p) => p.id === id)),
  );
  relevantCredits
    .filter((c) => c.status === "MATCHED")
    .forEach((c) => {
      if(c.settlementKey){if(!validCompletedSettlement(data,c.settlementKey))issues.push(`Bank-credit split/charge discrepancy: ${c.reference}`);return;}
      const ids = linkedPaymentIds(c),
        rows = ids.map((id) => data.payments.find((p) => p.id === id));
      if (
        !ids.length ||
        rows.some((p) => !p || p.status !== "CONFIRMED") ||
        rows.reduce((s, p) => s + cents(p?.amount ?? 0), 0) !== cents(c.amount)
      )
        issues.push(`Bank-credit allocation discrepancy: ${c.reference}`);
      if (rows.some((p) => p && p.paidAt > c.date))
        issues.push(`Bank credit predates its receipt: ${c.reference}`);
      if (
        ids.some(
          (id) =>
            data.bankCredits.filter((other) =>
              linkedPaymentIds(other).includes(id),
            ).length > 1,
        )
      )
        issues.push(`Receipt reused across bank credits: ${c.reference}`);
    });
  const invoiceIds = new Set(confirmed.map((p) => p.invoiceId));
  invoiceIds.forEach((id) => {
    const invoice = data.invoices.find((i) => i.id === id);
    if (
      invoice &&
      data.payments
        .filter(
          (p) =>
            p.invoiceId === id &&
            p.studentId === invoice.studentId &&
            p.status === "CONFIRMED",
        )
        .reduce((sum, p) => sum + cents(p.amount), 0) >
        invoice.items.reduce((sum, item) => sum + cents(item.amount), 0)
    )
      issues.push(
        `Confirmed receipts exceed invoice total: ${invoice.invoiceNumber}`,
      );
  });
  const bankTotal = credits.reduce((s, c) => s + cents(c.amount), 0) / 100;
  const ledgerTotal = confirmed.reduce((s, p) => s + cents(p.amount), 0) / 100;
  // Retain the exact source snapshot (not a security signature). Include all
  // financial records so even backdated edits/deletions invalidate an old review.
  const clean = (rows: object[]) =>
    rows
      .map((row) =>
        Object.fromEntries(
          Object.entries(row)
            .filter(
              ([key]) => !["evidenceDataUrl", "evidenceName"].includes(key),
            )
            .sort(([a], [b]) => a.localeCompare(b)),
        ),
      )
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const snapshot = JSON.stringify({
    from,
    to,
    payments: clean(data.payments),
    credits: clean(data.bankCredits),
    batches: clean(data.paymentBatches ?? []),
    invoices: clean(data.invoices),
    settlements: clean((data.bankSettlements ?? []).map(({sourceSnapshot,evidenceDataUrl,...rest})=>rest)),
    corrections: clean((data.financeCorrections ?? []).map(({sourceSnapshot,...rest})=>rest)),
  });
  const bankCharges=(data.bankSettlements??[]).filter(s=>s.status==='APPROVED' && inPeriod(s.creditIds.map(id=>data.bankCredits.find(c=>c.id===id)?.date??'').sort().at(-1)??'')).reduce((sum,s)=>sum+cents(s.charge),0)/100;
  return { bankTotal, ledgerTotal, bankCharges, issues: [...new Set(issues)], snapshot };
}
export function recordReconciliationReview(
  data: DemoData,
  input: {
    id: string;
    from: string;
    to: string;
    reviewer: "ACCOUNTANT" | "PRESIDENT";
    decision: "SIGNED_OFF" | "HELD";
    note: string;
    expectedSnapshot: string;
  },
  now = new Date().toISOString(),
): DemoData {
  if (
    !input.id ||
    (data.reconciliationReviews ?? []).some((r) => r.id === input.id)
  )
    throw new Error("This review already exists.");
  if (!["ACCOUNTANT", "PRESIDENT"].includes(input.reviewer))
    throw new Error("Choose an independent demonstration reviewer.");
  if (!["SIGNED_OFF", "HELD"].includes(input.decision))
    throw new Error("Choose a review decision.");
  if (input.to >= now.slice(0, 10))
    throw new Error(
      "Only completed days can be reviewed. Choose an end date before today.",
    );
  if (input.note.trim().length < 10 || input.note.length > 1500)
    throw new Error("Enter a review note of 10–1,500 characters.");
  const summary = reconciliationSummary(data, input.from, input.to);
  if (summary.snapshot !== input.expectedSnapshot)
    throw new Error(
      "Financial records changed. Refresh the period summary before reviewing.",
    );
  if (input.decision === "SIGNED_OFF" && summary.issues.length)
    throw new Error(
      "Resolve all listed exceptions before signing off, or record a hold decision.",
    );
  if (!(
    data.payments.some((p) => p.paidAt >= input.from && p.paidAt <= input.to) ||
    data.bankCredits.some((c) => c.date >= input.from && c.date <= input.to)
  ))
    throw new Error("There are no payment or bank records in this period.");
  const review: ReconciliationReview = {
    id: input.id,
    from: input.from,
    to: input.to,
    reviewer: input.reviewer,
    decision: input.decision,
    note: input.note.trim(),
    reviewedAt: now,
    snapshot: summary.snapshot,
    summary: {
      bankTotal: summary.bankTotal,
      ledgerTotal: summary.ledgerTotal,
      bankCharges: summary.bankCharges,
      issues: summary.issues,
    },
  };
  return {
    ...data,
    reconciliationReviews: [review, ...(data.reconciliationReviews ?? [])],
  };
}
