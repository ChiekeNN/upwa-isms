"use client";
import { useState, type FormEvent } from "react";
import { useDemo } from "../store";
import { linkedPaymentIds } from "../payment-batches";
import { settlementProgress, settlementReserved } from "../bank-settlements";
import { readFamilyEvidence, downloadFamilyPdf } from "../family-downloads";
import { naira, uid } from "../format";
import { Card, Button, inputClass } from "../ui";
export function BankSettlementsWorkspace() {
  const { data, commitFinance, notify } = useDemo();
  const [targetKey, setTargetKey] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [charge, setCharge] = useState("0"),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [reviewer, setReviewer] = useState<"ACCOUNTANT" | "PRESIDENT">(
      "ACCOUNTANT",
    ),
    [notes, setNotes] = useState<Record<string, string>>({});
  if (!data) return null;
  const records = data.bankSettlements ?? [];
  const targets = [
    ...(data.paymentBatches ?? [])
      .filter((b) => b.status === "PENDING_REVIEW")
      .map((b) => ({
        key: `batch:${b.id}`,
        label: `${b.kind === "CASH_DEPOSIT" ? "Cash deposit" : "Family transfer"} · ${b.reference} · ${naira(b.amount)}`,
      })),
    ...data.payments
      .filter(
        (p) =>
          p.status === "CONFIRMED" &&
          !p.batchId &&
          !data.bankCredits.some((c) => linkedPaymentIds(c).includes(p.id)) &&
          !(data.paymentBatches ?? []).some(
            (b) => b.status !== "REJECTED" && b.paymentIds.includes(p.id),
          ),
      )
      .map((p) => ({
        key: `payment:${p.id}`,
        label: `Receipt ${p.receiptNumber} · ${naira(p.amount)}`,
      })),
  ];
  let progress: ReturnType<typeof settlementProgress> | null = null;
  try {
    if (targetKey) progress = settlementProgress(data, targetKey);
  } catch {}
  const available = data.bankCredits.filter(
    (c) =>
      c.status === "UNMATCHED" &&
      !c.settlementKey &&
      !c.matchedBatchId &&
      !linkedPaymentIds(c).length &&
      !settlementReserved(data, c.id) &&
      (!progress || c.date >= progress.date),
  );
  const bankTotal = available
    .filter((c) => selected.includes(c.id))
    .reduce((s, c) => s + c.amount, 0);
  function downloadSample() {
    if (!progress) return;
    const net = Math.round((progress.remaining - (Number(charge) || 0)) * 100);
    if (net <= 0) {
      setError(
        "Choose a charge below the remaining target before generating sample credits.",
      );
      return;
    }
    const first = Math.floor(net / 2),
      suffix = uid("SAMPLE");
    const parts = first > 0 ? [first, net - first] : [net];
    const csv =
      "date,reference,description,amount\n" +
      parts
        .map(
          (amount, index) =>
            `${progress!.date},${suffix}-PART-${index + 1},GENERATED SAMPLE ONLY - split credit,${(amount / 100).toFixed(2)}`,
        )
        .join("\n") +
      "\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      a = document.createElement("a");
    a.href = url;
    a.download = "sample-split-bank-credits.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const file = f.get("evidence") as File,
        evidenceDataUrl = await readFamilyEvidence(file);
      const result = commitFinance({
        type: "PROPOSE_SETTLEMENT",
        id: uid("settlement"),
        targetKey,
        creditIds: selected,
        charge: Number(charge),
        reason,
        evidenceName: file.name,
        evidenceDataUrl,
      });
      if (!result.ok) throw new Error(result.error);
      setSelected([]);
      setCharge("0");
      setReason("");
      notify(
        "Split/charge proposal submitted",
        "success",
        "No fee receipt or bank match changes until independent demonstration review.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function review(id: string, decision: "APPROVE" | "REJECT") {
    const result = commitFinance({
      type: "REVIEW_SETTLEMENT",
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
      decision === "APPROVE"
        ? "Settlement proposal approved"
        : "Settlement proposal rejected",
      "success",
      "Partial family batches remain pending until fully covered. Charges are separate reconciliation adjustments, not new fee income or expense postings.",
    );
  }
  function release(key: string) {
    const result = commitFinance({
      type: "RELEASE_PARTIAL_SETTLEMENT",
      targetKey: key,
      reviewer,
      note: notes[key] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Partial settlement released",
      "success",
      "Bank credits are available again. Approval and release history is retained; no fee receipts were changed.",
    );
  }
  async function report(id: string) {
    const r = records.find((r) => r.id === id);
    if (!r) return;
    setBusy(true);
    try {
      await downloadFamilyPdf(
        "Split credit / bank charge review",
        [
          `Proposal: ${r.id}`,
          `Target: ${r.targetKey}`,
          `Status: ${r.status}`,
          `Bank credit IDs: ${r.creditIds.join(", ")}`,
          `Charge adjustment: NGN ${r.charge.toFixed(2)}`,
          `Prepared by: BURSAR / ${r.createdAt}`,
          `Reason: ${r.reason}`,
          `Reviewed: ${r.reviewedBy ?? "Pending"} / ${r.reviewedAt ?? "Pending"}`,
          `Decision note: ${r.reviewNote ?? "Pending"}`,
          `Release: ${r.releasedAt ?? "None"} / ${r.releaseNote ?? "None"}`,
          "Demonstration only. Charges are not posted to the expense ledger. No bank instruction or refund was sent.",
        ],
        `settlement-${r.id}.pdf`,
      );
    } catch {
      setError("Could not generate settlement report.");
    } finally {
      setBusy(false);
    }
  }
  const keys = [
    ...new Set(
      records.filter((r) => r.status === "APPROVED").map((r) => r.targetKey),
    ),
  ];
  return (
    <Card>
      <h3 className="text-xl font-bold text-upwa-navy">
        Bank charges & partial matching
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        Link several whole bank credits to one receipt or batch. Reviewed
        credits plus explicitly recorded charges must cover the target exactly
        before it is fully reconciled. Split references require an explanation
        and sample evidence.
      </p>
      <p className="mt-2 text-xs text-amber-900">
        Demonstration only. Charges are tracked as reconciliation adjustments,
        not expense-ledger postings. No money moves. Partial family transfers do
        not confirm any invoice allocation until the entire batch is covered.
      </p>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <label className="block text-sm font-semibold">
          Receipt or batch to reconcile
          <select
            aria-label="Settlement target"
            required
            className={`${inputClass} mt-1`}
            value={targetKey}
            onChange={(e) => {
              setTargetKey(e.target.value);
              setSelected([]);
            }}
          >
            <option value="">
              Select an unmatched receipt or pending batch
            </option>
            {targets.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {progress && (
          <p role="status" className="rounded-xl bg-slate-50 p-3 text-sm">
            Target {naira(progress.amount)} · Approved bank credits{" "}
            {naira(progress.bank)} · Charges {naira(progress.charges)} ·
            Unresolved <strong>{naira(progress.remaining)}</strong>
          </p>
        )}
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!progress || progress.complete || busy}
            onClick={downloadSample}
          >
            Download sample split-credit CSV
          </Button>
          <p className="mt-1 text-xs text-slate-500">
            Generated presentation data only, not independent bank evidence.
            Uses the remaining target less the charge below; import the CSV in
            Money trail before selecting credits.
          </p>
        </div>
        <fieldset disabled={!progress || busy}>
          <legend className="mb-2 text-sm font-semibold">
            Available bank credits (import sample CSV in Money trail first)
          </legend>
          <div className="max-h-48 space-y-2 overflow-auto">
            {available.map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-3 rounded-lg border p-2 text-sm"
              >
                <input
                  type="checkbox"
                  aria-label={`Settlement credit ${c.reference}`}
                  checked={selected.includes(c.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, c.id]
                        : selected.filter((id) => id !== c.id),
                    )
                  }
                />
                <span>
                  {c.reference} · {naira(c.amount)} · {c.date}
                </span>
              </label>
            ))}
          </div>
          {!available.length && (
            <p className="text-xs text-slate-500">
              No available bank credits. Import the positive credits before
              preparing this proposal.
            </p>
          )}
        </fieldset>
        <label className="block text-sm font-semibold">
          Bank charge for this proposal only (NGN)
          <input
            aria-label="Settlement charge"
            className={`${inputClass} mt-1`}
            type="number"
            required
            min="0"
            step="0.01"
            value={charge}
            onChange={(e) => setCharge(e.target.value)}
          />
        </label>
        <p className="text-sm">
          Selected credits {naira(bankTotal)} + charge{" "}
          {naira(Number(charge) || 0)} ={" "}
          {naira(bankTotal + (Number(charge) || 0))}
        </p>
        <label className="block text-sm font-semibold">
          Explain the split references and charge
          <textarea
            aria-label="Settlement reason"
            required
            minLength={10}
            maxLength={1500}
            className={`${inputClass} mt-1`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label className="block text-sm font-semibold">
          Sample evidence (PDF/JPEG/PNG, up to 350 KB)
          <input
            name="evidence"
            type="file"
            required
            accept="application/pdf,image/jpeg,image/png"
            className="mt-2 block w-full text-sm"
          />
        </label>
        <Button
          type="submit"
          disabled={busy || !progress || !selected.length || progress.complete}
        >
          Submit settlement proposal
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <label className="mt-5 block text-sm font-semibold">
        Independent demonstration reviewer
        <select
          aria-label="Settlement reviewer"
          className={`${inputClass} mt-1`}
          value={reviewer}
          onChange={(e) => setReviewer(e.target.value as typeof reviewer)}
        >
          <option value="ACCOUNTANT">Independent accountant</option>
          <option value="PRESIDENT">UPWA President</option>
        </select>
      </label>
      <div className="mt-4 space-y-3">
        {keys.map((key) => {
          let p;
          try {
            p = settlementProgress(data, key);
          } catch {
            return null;
          }
          return (
            <div className="rounded-xl bg-slate-50 p-3 text-sm" key={key}>
              <p className="font-bold">
                {p.reference} ·{" "}
                {p.complete ? "Fully reconciled" : "Partially reconciled"}
              </p>
              <p className="mt-1">
                Bank credits {naira(p.bank)} · Charges {naira(p.charges)} ·
                Remaining {naira(p.remaining)}
              </p>
              {!p.complete && (
                <>
                  <label className="mt-2 block">
                    Reason to release all approved partial credits
                    <textarea
                      aria-label={`Release reason ${key}`}
                      className={`${inputClass} mt-1`}
                      value={notes[key] ?? ""}
                      maxLength={1500}
                      onChange={(e) =>
                        setNotes({ ...notes, [key]: e.target.value })
                      }
                    />
                  </label>
                  <Button
                    className="mt-2"
                    size="sm"
                    variant="dangerOutline"
                    onClick={() => release(key)}
                  >
                    Release partial settlement
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 space-y-3">
        {records.map((r) => (
          <div key={r.id} className="rounded-xl border p-3 text-sm">
            <p className="font-bold">
              {r.targetKey} · {r.status.replaceAll("_", " ")}
            </p>
            <p className="mt-1">
              {r.creditIds
                .map(
                  (id) =>
                    data.bankCredits.find((c) => c.id === id)?.reference ?? id,
                )
                .join(", ")}{" "}
              · Charge {naira(r.charge)}
            </p>
            <p className="mt-1">{r.reason}</p>
            {r.status === "PENDING_REVIEW" ? (
              <>
                <label className="mt-2 block font-semibold">
                  Review note
                  <textarea
                    aria-label={`Settlement note ${r.id}`}
                    className={`${inputClass} mt-1`}
                    maxLength={1500}
                    value={notes[r.id] ?? ""}
                    onChange={(e) =>
                      setNotes({ ...notes, [r.id]: e.target.value })
                    }
                  />
                </label>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    disabled={(notes[r.id] ?? "").trim().length < 10}
                    onClick={() => review(r.id, "APPROVE")}
                  >
                    Approve settlement proposal
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={(notes[r.id] ?? "").trim().length < 10}
                    onClick={() => review(r.id, "REJECT")}
                  >
                    Reject settlement proposal
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs">
                Reviewed by {r.reviewedBy} · {r.reviewNote}
              </p>
            )}
            {r.releaseNote && (
              <p className="mt-2 text-xs">
                Released by {r.releasedBy}: {r.releaseNote}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                download={r.evidenceName}
                href={r.evidenceDataUrl}
                className="inline-flex items-center rounded-lg border px-3 py-2 text-xs font-semibold"
              >
                Download settlement evidence
              </a>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void report(r.id)}
              >
                Download settlement report
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
