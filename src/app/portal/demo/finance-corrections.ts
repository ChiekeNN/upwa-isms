import { settlementProgress } from "./bank-settlements";
import type { DemoData, FinanceCorrection } from "./types";
import { linkedPaymentIds } from "./payment-batches";
import { reconciliationSummary } from "./reconciliation-review";
export type CorrectionAction =
  | {
      type: "REQUEST_CORRECTION";
      id: string;
      paymentId: string;
      kind: "UNMATCH" | "REVERSE";
      reason: string;
    }
  | {
      type: "REVIEW_CORRECTION";
      id: string;
      decision: "APPROVE" | "REJECT";
      reviewer: "ACCOUNTANT" | "PRESIDENT";
      note: string;
    };
export function correctionScope(data: DemoData, paymentId: string) {
  const ids = new Set([paymentId]),
    credits = new Set<string>(),
    batches = new Set<string>();
  let changed = true;
  while (changed) {
    const size = ids.size;
    data.bankCredits
      .filter((c) => linkedPaymentIds(c).some((id) => ids.has(id)))
      .forEach((c) => {
        credits.add(c.id);
        linkedPaymentIds(c).forEach((id) => ids.add(id));
      });
    (data.paymentBatches ?? [])
      .filter(
        (b) =>
          b.status === "CONFIRMED" && b.paymentIds.some((id) => ids.has(id)),
      )
      .forEach((b) => {
        batches.add(b.id);
        b.paymentIds.forEach((id) => ids.add(id));
      });
    changed = ids.size !== size;
  }
  return {
    paymentIds: [...ids].sort(),
    creditIds: [...credits].sort(),
    batchIds: [...batches].sort(),
  };
}
export const correctionSource = (data: DemoData) =>
  reconciliationSummary(
    { ...data, financeCorrections: [] },
    "1900-01-01",
    "9999-12-31",
  ).snapshot;
export function applyCorrection(
  data: DemoData,
  action: CorrectionAction,
  now = new Date().toISOString(),
): DemoData {
  const requests = data.financeCorrections ?? [];
  if (action.type === "REQUEST_CORRECTION") {
    if (!action.id || requests.some((r) => r.id === action.id))
      throw new Error("This correction request already exists.");
    if (!["UNMATCH", "REVERSE"].includes(action.kind))
      throw new Error("Choose a correction type.");
    if (action.reason.trim().length < 10 || action.reason.length > 1500)
      throw new Error("Enter a correction reason of 10–1,500 characters.");
    const scope = correctionScope(data, action.paymentId);
    if (
      scope.paymentIds.some(
        (id) =>
          !data.payments.some((p) => p.id === id && p.status === "CONFIRMED"),
      )
    )
      throw new Error(
        "Only groups of existing confirmed receipts can be corrected.",
      );
    if (
      (data.paymentBatches ?? []).some(
        (b) =>
          b.status === "PENDING_REVIEW" &&
          b.paymentIds.some((id) => scope.paymentIds.includes(id)),
      )
    )
      throw new Error(
        "Review or reject the pending deposit batch before requesting a correction.",
      );
    if (
      action.kind === "UNMATCH" &&
      (scope.paymentIds.length !== 1 || scope.batchIds.length)
    )
      throw new Error(
        "Bank-match-only correction currently supports a standalone receipt. For a grouped payment, use the whole-group reversal workflow.",
      );
    const settlements=(data.bankSettlements??[]).filter(s=>s.status==='PENDING_REVIEW'||s.status==='APPROVED');
    const touches=(key:string)=>{try{return settlementProgress(data,key).paymentIds.some(id=>scope.paymentIds.includes(id));}catch{return true;}};
    if(settlements.some(s=>touches(s.targetKey) && (s.status==='PENDING_REVIEW'||!settlementProgress(data,s.targetKey).complete)))throw new Error('Resolve the pending or partial settlement before requesting a correction.');
    if(action.kind==='UNMATCH'&&settlements.some(s=>touches(s.targetKey)))throw new Error('Split/charge settlements require a whole-group reversal; match-only correction is not supported.');
    if (action.kind === "UNMATCH" && !scope.creditIds.length)
      throw new Error("There is no bank match to remove.");
    if (
      requests.some(
        (r) =>
          r.status === "PENDING_REVIEW" &&
          r.paymentIds.some((id) => scope.paymentIds.includes(id)),
      )
    )
      throw new Error(
        "A correction is already awaiting review for this group.",
      );
    const request: FinanceCorrection = {
      id: action.id,
      paymentId: action.paymentId,
      ...scope,
      kind: action.kind,
      reason: action.reason.trim(),
      createdAt: now,
      createdBy: "BURSAR",
      status: "PENDING_REVIEW",
      sourceSnapshot: correctionSource(data),
    };
    return { ...data, financeCorrections: [request, ...requests] };
  }
  const request = requests.find((r) => r.id === action.id);
  if (!request || request.status !== "PENDING_REVIEW")
    throw new Error("This request is missing or already reviewed.");
  if (!["ACCOUNTANT", "PRESIDENT"].includes(action.reviewer))
    throw new Error("Choose a reviewer different from the bursary preparer.");
  if (
    !["APPROVE", "REJECT"].includes(action.decision) ||
    action.note.trim().length < 10 ||
    action.note.length > 1500
  )
    throw new Error(
      "Choose a decision and enter a review note of 10–1,500 characters.",
    );
  const reviewed: FinanceCorrection = {
    ...request,
    status: action.decision === "APPROVE" ? "APPROVED" : "REJECTED",
    reviewedAt: now,
    reviewedBy: action.reviewer,
    reviewNote: action.note.trim(),
  };
  const base = {
    ...data,
    financeCorrections: requests.map((r) =>
      r.id === request.id ? reviewed : r,
    ),
  };
  if (action.decision === "REJECT") return base;
  if (correctionSource(data) !== request.sourceSnapshot)
    throw new Error(
      "Financial records changed. Reject this stale request and prepare a new correction after reviewing the updated group.",
    );
  const batchIds = new Set(request.batchIds),
    paymentIds = new Set(request.paymentIds),
    creditIds = new Set(request.creditIds);
  return {
    ...base,
    // Source snapshot on the request preserves the original receipt and match.
    payments: data.payments.map((p) =>
      paymentIds.has(p.id) && request.kind === "REVERSE"
        ? { ...p, status: "REVERSED" as const }
        : p,
    ),
    bankSettlements: (data.bankSettlements??[]).map(s=>s.status==='APPROVED'&&s.creditIds.some(id=>creditIds.has(id))?{...s,status:'REVERSED' as const}:s),
    bankCredits: data.bankCredits.map((c) =>
      creditIds.has(c.id)
        ? {
            ...c,
            status: "UNMATCHED" as const,
            matchedPaymentId: null,
            matchedPaymentIds: [],
            matchedBatchId: undefined,
            settlementKey: undefined,
            matchedReceiptNumber: null,
            studentId: null,
            note: `${c.note ?? ""}\nMatch removed by correction ${request.id}. ${action.note.trim()}`,
          }
        : c,
    ),
    paymentBatches: (data.paymentBatches ?? []).map((b) =>
      batchIds.has(b.id)
        ? {
            ...b,
            status: "REVERSED" as const,
            matchedBankCreditId: undefined,
            history: [
              ...b.history,
              {
                at: now,
                action:
                  request.kind === "REVERSE"
                    ? "RECEIPTS_REVERSED"
                    : "BANK_MATCH_REMOVED",
                by: action.reviewer,
                note: `${request.id}: ${action.note.trim()}`,
              },
            ],
          }
        : b,
    ),
  };
}
