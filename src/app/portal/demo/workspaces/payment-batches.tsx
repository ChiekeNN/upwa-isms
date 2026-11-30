"use client";
import { FormEvent, useState } from "react";
import { BankSettlementsWorkspace } from "./bank-settlements";
import { FinanceCorrectionsWorkspace } from "./finance-corrections";
import { ReconciliationPeriodReview } from "./reconciliation-review";
import { useDemo } from "../store";
import { batchCandidates, cashAvailable } from "../payment-batches";
import { readFamilyEvidence, downloadFamilyPdf } from "../family-downloads";
import { fullName, naira, uid } from "../format";
import { Badge, Button, Card, Modal, inputClass } from "../ui";

/** All actions are presentation roles, not a replacement for live authorisation. */
export function PaymentBatchesWorkspace() {
  const { data, commitFinance, notify } = useDemo();
  const [open, setOpen] = useState(false),
    [chosen, setChosen] = useState<string[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [credits, setCredits] = useState<Record<string, string>>({}),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [reviewers, setReviewers] = useState<
      Record<string, "BURSAR" | "ACCOUNTANT" | "PRESIDENT">
    >({});
  if (!data) return null;
  const batches = data.paymentBatches ?? [],
    cash = cashAvailable(data),
    total = cash
      .filter((p) => chosen.includes(p.id))
      .reduce((sum, p) => sum + p.amount, 0);
  function review(id: string, decision: "CONFIRM" | "REJECT") {
    const result = commitFinance({
      type: "REVIEW_BATCH",
      id,
      decision,
      creditId: credits[id],
      note: notes[id] ?? "",
      reviewer: reviewers[id] ?? "ACCOUNTANT",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      decision === "CONFIRM" ? "Batch matched and confirmed" : "Batch rejected",
      "success",
      decision === "CONFIRM"
        ? "The bank credit and every allocation were updated together. No extra income was created."
        : "Original evidence and decision history are retained.",
    );
  }
  async function submitCash(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const file = f.get("evidence") as File,
        evidenceDataUrl = await readFamilyEvidence(file);
      const result = commitFinance({
        type: "CREATE_CASH_BATCH",
        id: uid("cashbatch"),
        paymentIds: chosen,
        reference: String(f.get("reference") ?? ""),
        date: String(f.get("date") ?? ""),
        bank: String(f.get("bank") ?? ""),
        senderName: String(f.get("sender") ?? ""),
        evidenceName: file.name,
        evidenceDataUrl,
      });
      if (!result.ok) throw new Error(result.error);
      setOpen(false);
      setChosen([]);
      notify(
        "Cash deposit batch prepared",
        "success",
        "Existing fee receipts remain unchanged. Another demonstration role must match the deposit against a bank credit.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function downloadBankSample(id: string) {
    const batch = batches.find((b) => b.id === id);
    if (!batch) return;
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = `date,reference,description,amount\n${batch.date},${quote(batch.reference)},${quote("GENERATED SAMPLE ONLY - " + batch.kind)},${batch.amount.toFixed(2)}\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `sample-bank-credit-${batch.id}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function downloadBatch(id: string) {
    const batch = batches.find((b) => b.id === id);
    if (!batch) return;
    setBusy(true);
    setError("");
    try {
      await downloadFamilyPdf(
        "Reconciliation batch review",
        [
          `Batch: ${batch.id}`,
          `Kind: ${batch.kind}`,
          `Reference: ${batch.reference}`,
          `Amount: NGN ${batch.amount.toFixed(2)}`,
          `Status: ${batch.status}`,
          `Prepared by: ${batch.createdBy}`,
          `Bank credit: ${batch.matchedBankCreditId ?? "Not linked"}`,
          ...batch.paymentIds.map((id) => {
            const p = data!.payments.find((p) => p.id === id);
            return p
              ? `${p.receiptNumber} / ${p.invoiceId} / NGN ${p.amount.toFixed(2)}`
              : `Missing allocation ${id}`;
          }),
          ...batch.history.map(
            (h) => `${h.at}: ${h.by} / ${h.action} / ${h.note}`,
          ),
        ],
        `batch-${batch.id}.pdf`,
      );
    } catch {
      setError("Could not generate the batch report.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <BankSettlementsWorkspace />
      <ReconciliationPeriodReview />
      <FinanceCorrectionsWorkspace />
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-upwa-navy">
              Grouped transfers & cash deposits
            </h3>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              One bank credit can cover several invoice allocations or cash
              receipts. Exact reference and full total must agree; receipts
              cannot be reused. Import the sample credit in President’s Office →
              Money trail before confirming a batch.
            </p>
          </div>
          <Button
            onClick={() => {
              setError("");
              setOpen(true);
            }}
          >
            Prepare cash deposit batch
          </Button>
        </div>
        <p className="mt-3 text-sm">
          {cash.length} confirmed cash receipt(s) available for deposit ·{" "}
          {naira(cash.reduce((sum, p) => sum + p.amount, 0))}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Demonstration roles simulate preparation and independent review; they
          are not actual authentication. Cash was counted as income when the fee
          receipt was confirmed. Banking it must not count it again.
        </p>
      </Card>
      {error && !open && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      {batches.length === 0 && (
        <Card>
          No batches yet. Submit a sibling transfer from Family Portal → Fees &
          payments, or record a cash payment in Bursary and prepare a cash
          deposit batch.
        </Card>
      )}
      {batches.map((b) => {
        const candidates = batchCandidates(data, b);
        return (
          <Card key={b.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-upwa-navy">
                  {b.kind === "FAMILY_TRANSFER"
                    ? "Family transfer"
                    : "Cash deposit"}{" "}
                  · {b.reference}
                </h4>
                <p className="mt-1 text-sm text-slate-500">
                  {naira(b.amount)} · {b.date} · {b.bank} ·{" "}
                  {b.paymentIds.length} allocation(s)
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Preparer role: {b.createdBy} · Evidence: {b.evidenceName}
                </p>
              </div>
              <Badge
                tone={
                  b.status === "CONFIRMED"
                    ? "green"
                    : b.status === "REJECTED"
                      ? "red"
                      : "orange"
                }
              >
                {b.status.replaceAll("_", " ")}
              </Badge>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {b.paymentIds.map((id) => {
                const p = data.payments.find((p) => p.id === id),
                  s = data.students.find((s) => s.id === p?.studentId);
                return (
                  <li key={id}>
                    {p
                      ? `${s ? fullName(s) : "Pupil"} · ${p.receiptNumber} · ${naira(p.amount)}`
                      : "Missing record: review required"}
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                download={b.evidenceName}
                href={b.evidenceDataUrl}
                className="inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-semibold text-upwa-navy"
              >
                Download original evidence
              </a>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void downloadBatch(b.id)}
              >
                Download batch report
              </Button>
              {b.status === "PENDING_REVIEW" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadBankSample(b.id)}
                >
                  Download sample bank credit CSV
                </Button>
              )}
            </div>
            {b.status === "PENDING_REVIEW" ? (
              <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <label className="text-sm font-semibold">
                  Independent demonstration reviewer
                  <select
                    aria-label={`Reviewer for ${b.reference}`}
                    className={`${inputClass} mt-1`}
                    value={reviewers[b.id] ?? "ACCOUNTANT"}
                    onChange={(e) =>
                      setReviewers({
                        ...reviewers,
                        [b.id]: e.target.value as
                          "ACCOUNTANT" | "BURSAR" | "PRESIDENT",
                      })
                    }
                  >
                    <option value="ACCOUNTANT">Independent accountant</option>
                    <option value="PRESIDENT">UPWA President</option>
                    {b.createdBy !== "BURSAR" && (
                      <option value="BURSAR">Bursary reviewer</option>
                    )}
                  </select>
                </label>
                <label className="text-sm font-semibold">
                  Unused bank credit
                  <select
                    aria-label={`Bank credit for ${b.reference}`}
                    className={`${inputClass} mt-1`}
                    value={credits[b.id] ?? ""}
                    onChange={(e) =>
                      setCredits({ ...credits, [b.id]: e.target.value })
                    }
                  >
                    <option value="">
                      Select exact reference / amount match
                    </option>
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.reference} · {naira(c.amount)} · {c.date}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold sm:col-span-2">
                  Review note
                  <textarea
                    aria-label={`Review note for ${b.reference}`}
                    minLength={5}
                    maxLength={1000}
                    className={`${inputClass} mt-1`}
                    value={notes[b.id] ?? ""}
                    onChange={(e) =>
                      setNotes({ ...notes, [b.id]: e.target.value })
                    }
                  />
                </label>
                {!candidates.length && (
                  <p className="text-xs text-amber-800 sm:col-span-2">
                    No eligible bank credit. Import the deposit/transfer
                    reference and exact total in Money trail. For a
                    presentation, use “Download sample bank credit CSV” and
                    import it in Money trail. A generated sample is not
                    independent bank evidence. For split credits or bank charges,
                    use Bank charges &amp; partial matching above. For reversals,
                    use Payment corrections &amp; reversals.
                  </p>
                )}
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <Button
                    size="sm"
                    disabled={
                      !credits[b.id] ||
                      !candidates.some((c) => c.id === credits[b.id])
                    }
                    onClick={() => review(b.id, "CONFIRM")}
                  >
                    Confirm whole batch
                  </Button>
                  <Button
                    size="sm"
                    variant="dangerOutline"
                    onClick={() => review(b.id, "REJECT")}
                  >
                    Reject batch
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm">
                Reviewed by {b.reviewedBy}: {b.reviewNote}
                {b.matchedBankCreditId
                  ? ` · Bank credit ${b.matchedBankCreditId}`
                  : ""}
              </p>
            )}
            <details className="mt-3 text-xs text-slate-500">
              <summary className="cursor-pointer font-semibold">
                Decision history
              </summary>
              {b.history.map((h, i) => (
                <p key={i} className="mt-2">
                  {h.at} · {h.by} · {h.action}: {h.note}
                </p>
              ))}
            </details>
          </Card>
        );
      })}
      <Modal
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title="Prepare cash deposit batch"
        subtitle="Select existing confirmed cash receipts; this creates no new fee income"
      >
        <form onSubmit={submitCash} className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-bold">
              Cash receipts not already banked or reserved
            </legend>
            <div className="max-h-64 space-y-2 overflow-auto">
              {cash.map((p) => (
                <label
                  key={p.id}
                  className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={chosen.includes(p.id)}
                    onChange={(e) =>
                      setChosen(
                        e.target.checked
                          ? [...chosen, p.id]
                          : chosen.filter((id) => id !== p.id),
                      )
                    }
                  />
                  <span>
                    {p.receiptNumber} · {naira(p.amount)}
                    <span className="block text-xs text-slate-500">
                      {data.students.find((s) => s.id === p.studentId)
                        ?.firstName ?? "Pupil"}{" "}
                      · collected {p.paidAt}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {!cash.length && (
              <p className="text-sm text-slate-500">
                No available cash receipts. Record a new confirmed CASH BURSARY
                payment against an invoice first. Existing seeded cash is
                already banked.
              </p>
            )}
          </fieldset>
          <p className="font-bold">Deposit total: {naira(total)}</p>
          {(
            [
              ["date", "Bank deposit date", "date"],
              ["reference", "Bank deposit reference", "text"],
              ["bank", "Receiving bank", "text"],
              ["sender", "Depositor’s name", "text"],
            ] as const
          ).map(([name, label, type]) => (
            <label key={name} className="block text-sm font-semibold">
              {label}
              <input
                className={`${inputClass} mt-1`}
                type={type}
                max={
                  type === "date"
                    ? new Date().toISOString().slice(0, 10)
                    : undefined
                }
                name={name}
                required
                maxLength={160}
              />
            </label>
          ))}
          <label className="block text-sm font-semibold">
            Sample deposit slip (PDF/JPEG/PNG, up to 350 KB)
            <input
              name="evidence"
              required
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="mt-2 block w-full text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || chosen.length === 0}>
            {busy ? "Preparing…" : "Save for independent review"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
