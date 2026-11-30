"use client";
import { useState } from "react";
import { useDemo } from "../store";
import { correctionScope } from "../finance-corrections";
import { downloadFamilyPdf } from "../family-downloads";
import { Button, Card, inputClass } from "../ui";
import { naira, uid } from "../format";
export function FinanceCorrectionsWorkspace() {
  const { data, commitFinance, notify } = useDemo();
  const [paymentId, setPaymentId] = useState(""),
    [kind, setKind] = useState<"UNMATCH" | "REVERSE">("UNMATCH"),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [reviewer, setReviewer] = useState<"ACCOUNTANT" | "PRESIDENT">(
      "ACCOUNTANT",
    ),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  const selected = data.payments.find((p) => p.id === paymentId),
    scope = selected ? correctionScope(data, selected.id) : null;
  function request() {
    const result = commitFinance({
      type: "REQUEST_CORRECTION",
      id: uid("correction"),
      paymentId,
      kind,
      reason,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setReason("");
    notify(
      "Correction submitted for independent demonstration review",
      "success",
      "No receipts or bank matches have changed yet.",
    );
  }
  function review(id: string, decision: "APPROVE" | "REJECT") {
    const result = commitFinance({
      type: "REVIEW_CORRECTION",
      id,
      decision,
      reviewer,
      note: notes[id] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      decision === "APPROVE" ? "Correction approved" : "Correction rejected",
      "success",
      "Original financial records are retained in the request snapshot. No money has been moved.",
    );
  }
  async function report(id: string) {
    const r = data!.financeCorrections.find((r) => r.id === id);
    if (!r) return;
    setBusy(true);
    try {
      await downloadFamilyPdf(
        "Payment correction review",
        [
          `Request: ${r.id}`,
          `Action: ${r.kind}`,
          `Status: ${r.status}`,
          `Prepared: ${r.createdAt} / ${r.createdBy}`,
          `Reason: ${r.reason}`,
          `Receipt IDs: ${r.paymentIds.join(", ")}`,
          `Original bank credit IDs: ${r.creditIds.join(", ") || "None"}`,
          `Original batch IDs: ${r.batchIds.join(", ") || "None"}`,
          `Reviewed: ${r.reviewedAt ?? "Pending"} / ${r.reviewedBy ?? "Pending"}`,
          `Review note: ${r.reviewNote ?? "Pending"}`,
          "No refund or bank reversal was sent. This is a browser-local demonstration.",
        ],
        `correction-${r.id}.pdf`,
      );
    } catch {
      setError("Could not generate the correction report.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <h3 className="text-xl font-bold text-upwa-navy">
        Payment corrections & reversals
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        Remove an incorrect bank match from a standalone receipt, or reverse the
        fee postings for an entire linked group. The original receipt numbers,
        bank credits and source snapshot are retained. A reversal reopens
        invoice balances; it is not a refund.
      </p>
      <p className="mt-2 text-xs text-amber-900">
        Simulated roles only. No real banking, refunds or money movement. Bank
        credits are never deleted or reduced: an approved reversal leaves them
        unmatched for investigation. Grouped match-only corrections and
        replacement allocations are separate future work.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          Confirmed receipt
          <select
            aria-label="Correction receipt"
            className={`${inputClass} mt-1`}
            value={paymentId}
            onChange={(e) => setPaymentId(e.target.value)}
          >
            <option value="">Select a receipt</option>
            {data.payments
              .filter((p) => p.status === "CONFIRMED")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.receiptNumber} · {naira(p.amount)} ·{" "}
                  {data.students.find((s) => s.id === p.studentId)?.firstName ??
                    p.studentId}
                </option>
              ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Correction action
          <select
            aria-label="Correction action"
            className={`${inputClass} mt-1`}
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
          >
            <option value="UNMATCH">
              Remove bank match only — standalone receipt
            </option>
            <option value="REVERSE">
              Reverse fee posting — whole linked group
            </option>
          </select>
        </label>
      </div>
      {scope && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">
            Affected group: {scope.paymentIds.length} receipt(s),{" "}
            {scope.creditIds.length} bank credit(s), {scope.batchIds.length}{" "}
            batch(es)
          </p>
          <ul className="mt-2 max-h-40 overflow-auto">
            {scope.paymentIds.map((id) => {
              const p = data.payments.find((p) => p.id === id);
              return (
                <li key={id}>
                  {p?.receiptNumber ?? id} · {naira(p?.amount ?? 0)}
                </li>
              );
            })}
          </ul>
          <p className="mt-2">
            {kind === "REVERSE"
              ? "Approval reverses every listed fee posting, including other children’s allocations or cash receipts in the same linked group. Their invoice balances reopen."
              : "Approval keeps the confirmed fee receipt and balance unchanged but removes its bank match. Use Money trail to review a new exact reference/amount match."}
          </p>
        </div>
      )}
      <label className="mt-3 block text-sm font-semibold">
        Reason for correction
        <textarea
          aria-label="Correction reason"
          className={`${inputClass} mt-1`}
          value={reason}
          maxLength={1500}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <Button
        className="mt-3"
        disabled={!selected || reason.trim().length < 10}
        onClick={request}
      >
        Submit correction for review
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 space-y-4">
        {(data.financeCorrections ?? []).map((r) => (
          <div key={r.id} className="rounded-xl border p-3 text-sm">
            <p className="font-bold">
              {r.kind === "UNMATCH"
                ? "Bank-match correction"
                : "Whole-group fee reversal"}{" "}
              · {r.status.replaceAll("_", " ")}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {r.id} · Prepared by BURSAR · {r.createdAt}
            </p>
            <p className="mt-2">{r.reason}</p>
            <p className="mt-1">
              {r.paymentIds.length} receipt(s) · {r.creditIds.length} bank
              credit(s)
            </p>
            {r.status === "PENDING_REVIEW" ? (
              <div className="mt-3 space-y-3">
                <label className="block text-sm font-semibold">
                  Independent demonstration reviewer
                  <select
                    aria-label={`Correction reviewer ${r.id}`}
                    className={`${inputClass} mt-1`}
                    value={reviewer}
                    onChange={(e) =>
                      setReviewer(e.target.value as typeof reviewer)
                    }
                  >
                    <option value="ACCOUNTANT">Independent accountant</option>
                    <option value="PRESIDENT">UPWA President</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold">
                  Decision note
                  <textarea
                    aria-label={`Correction note ${r.id}`}
                    className={`${inputClass} mt-1`}
                    value={notes[r.id] ?? ""}
                    maxLength={1500}
                    onChange={(e) =>
                      setNotes({ ...notes, [r.id]: e.target.value })
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="dangerOutline"
                    disabled={(notes[r.id] ?? "").trim().length < 10}
                    onClick={() => review(r.id, "APPROVE")}
                  >
                    Approve correction
                  </Button>
                  <Button
                    variant="outline"
                    disabled={(notes[r.id] ?? "").trim().length < 10}
                    onClick={() => review(r.id, "REJECT")}
                  >
                    Reject correction
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-2">
                {r.reviewedBy} · {r.reviewNote}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void report(r.id)}
              >
                Download correction report
              </Button>
              <a
                className="inline-flex items-center rounded-lg border px-3 py-2 text-xs font-semibold"
                href={`data:application/json;charset=utf-8,${encodeURIComponent(r.sourceSnapshot)}`}
                download={`original-finance-${r.id}.json`}
              >
                Download original source snapshot
              </a>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
