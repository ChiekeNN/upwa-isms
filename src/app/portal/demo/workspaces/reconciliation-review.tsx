"use client";
import { useState } from "react";
import { useDemo } from "../store";
import { reconciliationSummary } from "../reconciliation-review";
import { downloadFamilyPdf } from "../family-downloads";
import { naira, uid } from "../format";
import { Button, Card, inputClass } from "../ui";
export function ReconciliationPeriodReview() {
  const { data, commitFinance, notify } = useDemo();
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(yesterday.slice(0, 8) + "01"),
    [to, setTo] = useState(yesterday),
    [reviewer, setReviewer] = useState<"ACCOUNTANT" | "PRESIDENT">(
      "ACCOUNTANT",
    ),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  let summary: ReturnType<typeof reconciliationSummary> | null = null;
  try {
    summary = reconciliationSummary(data, from, to);
  } catch {
    /* Date fields may be incomplete while typing. */
  }
  function record(decision: "SIGNED_OFF" | "HELD") {
    if (!summary) return;
    const result = commitFinance({
      type: "RECORD_PERIOD_REVIEW",
      id: uid("recon"),
      from,
      to,
      reviewer,
      decision,
      note,
      expectedSnapshot: summary.snapshot,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setNote("");
    notify(
      decision === "SIGNED_OFF"
        ? "Demonstration period signed off"
        : "Period review held",
      "success",
      "The source snapshot and review note have been retained. Later financial changes invalidate the review.",
    );
  }
  async function download(id: string) {
    const review = data!.reconciliationReviews.find((r) => r.id === id);
    if (!review) return;
    setBusy(true);
    setError("");
    try {
      const current =
        reconciliationSummary(data!, review.from, review.to).snapshot ===
        review.snapshot;
      await downloadFamilyPdf(
        "Reconciliation period review",
        [
          `Period: ${review.from} to ${review.to}`,
          `Decision: ${review.decision}`,
          `Recorded: ${review.reviewedAt}`,
          `Simulated reviewer: ${review.reviewer}`,
          `Source snapshot: ${current ? "Current" : "Changed - re-review required"}`,
          `Bank credits: NGN ${review.summary.bankTotal.toFixed(2)}`,
          `Confirmed fee receipts: NGN ${review.summary.ledgerTotal.toFixed(2)}`,
          `Reviewed charge adjustments: NGN ${(review.summary.bankCharges??0).toFixed(2)} (latest linked credit date; not expense-ledger postings)`,
          `Note: ${review.note}`,
          ...review.summary.issues.map((i) => "Exception: " + i),
          "Demonstration only. No authenticated approval, ledger lock or independent bank verification.",
        ],
        `reconciliation-${review.id}.pdf`,
      );
    } catch {
      setError("Could not download the review report.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <h3 className="text-xl font-bold text-upwa-navy">
        Reconciliation-period review
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        Review completed days before sign-off. Unmatched credits, pending
        claims, missing or reused receipt links and mismatched allocations block
        approval. Bank and receipt totals are shown separately: deposit timing
        can differ.
      </p>
      <p className="mt-2 text-xs text-amber-900">
        Demonstration only: reviewer roles are simulated. This records a review
        snapshot, not a locked accounting period or authenticated approval. Any
        subsequent financial change marks previous reviews as needing re-review.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold">
          Period start
          <input
            aria-label="Reconciliation period start"
            type="date"
            className={`${inputClass} mt-1`}
            max={to}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="text-sm font-semibold">
          Period end
          <input
            aria-label="Reconciliation period end"
            type="date"
            className={`${inputClass} mt-1`}
            max={yesterday}
            min={from}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label className="text-sm font-semibold">
          Independent demonstration reviewer
          <select
            className={`${inputClass} mt-1`}
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value as typeof reviewer)}
          >
            <option value="ACCOUNTANT">Independent accountant</option>
            <option value="PRESIDENT">UPWA President</option>
          </select>
        </label>
      </div>
      {summary ? (
        <>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
            <p>
              Bank credits: <strong>{naira(summary.bankTotal)}</strong> ·
              Confirmed fee receipts:{" "}
              <strong>{naira(summary.ledgerTotal)}</strong>
            </p>
            <p className="mt-1">Reviewed bank-charge adjustments: {naira(summary.bankCharges)} (by latest linked credit date; not posted to expenses)</p>
            <p className="mt-1 font-semibold">
              {summary.issues.length} unresolved exception(s)
            </p>
          </div>
          {summary.issues.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold">
                View exceptions to resolve
              </summary>
              <ul className="mt-2 max-h-64 list-disc space-y-1 overflow-auto pl-5">
                {summary.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      ) : (
        <p role="status" className="mt-3 text-sm text-amber-900">
          Choose a valid date range to review.
        </p>
      )}
      <label className="mt-4 block text-sm font-semibold">
        Period review note
        <textarea
          aria-label="Period review note"
          className={`${inputClass} mt-1`}
          maxLength={1500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What was checked, or what must be resolved before sign-off"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          disabled={
            !summary ||
            summary.issues.length > 0 ||
            to > yesterday ||
            note.trim().length < 10
          }
          onClick={() => record("SIGNED_OFF")}
        >
          Sign off demonstration period
        </Button>
        <Button
          variant="outline"
          disabled={!summary || to > yesterday || note.trim().length < 10}
          onClick={() => record("HELD")}
        >
          Record hold / exceptions
        </Button>
      </div>
      <div className="mt-5 space-y-3">
        {(data.reconciliationReviews ?? []).map((review) => {
          const current =
            reconciliationSummary(data, review.from, review.to).snapshot ===
            review.snapshot;
          return (
            <div className="rounded-xl border p-3 text-sm" key={review.id}>
              <p className="font-semibold">
                {review.from} – {review.to} ·{" "}
                {review.decision === "SIGNED_OFF"
                  ? "Signed off"
                  : "Held for review"}
              </p>
              <p
                className={`mt-1 text-xs ${current ? "text-slate-500" : "font-semibold text-amber-900"}`}
              >
                {current
                  ? "Source snapshot unchanged"
                  : "Financial records changed — re-review required"}{" "}
                · {review.reviewer} · {review.reviewedAt}
              </p>
              <p className="mt-2">{review.note}</p>
              <p className="mt-1 text-xs">
                {review.summary.issues.length} exception(s) at review
              </p>
              <Button
                className="mt-2"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void download(review.id)}
              >
                Download period review
              </Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
