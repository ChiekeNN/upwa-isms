"use client";
import { FormEvent, useState } from "react";
import { useDemo } from "../store";
import { familyInvoices, invoiceOutstanding } from "../family";
import { settlementProgress } from "../bank-settlements";
import { cents } from "../payment-batches";
import { readFamilyEvidence } from "../family-downloads";
import { fullName, naira, uid } from "../format";
import { Badge, Button, Card, Modal, inputClass } from "../ui";

export function FamilyTransferAllocation({
  guardianId,
}: {
  guardianId: string;
}) {
  const { data, commitFinance, notify } = useDemo();
  const [open, setOpen] = useState(false),
    [amounts, setAmounts] = useState<Record<string, string>>({}),
    [total, setTotal] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!data) return null;
  const invoices = familyInvoices(data, guardianId);
  const batches = (data.paymentBatches ?? []).filter(
    (b) => b.kind === "FAMILY_TRANSFER" && b.guardianId === guardianId,
  );
  const balances = invoices.map(invoice => {
    const outstanding = invoiceOutstanding(invoice, data.payments);
    const pending = data.payments.filter(p => p.invoiceId === invoice.id && p.studentId === invoice.studentId && p.status === 'PENDING_REVIEW').reduce((sum,p) => sum + cents(p.amount), 0) / 100;
    return {invoice, outstanding, pending, available: Math.max(0, cents(outstanding) - cents(pending)) / 100};
  });
  const availableTotal = balances.reduce((sum,row) => sum + cents(row.available), 0) / 100;
  const pendingTotal = balances.reduce((sum,row) => sum + cents(row.pending), 0) / 100;
  const allocated =
    invoices.reduce(
      (sum, i) =>
        sum +
        (Number.isFinite(Number(amounts[i.id]))
          ? cents(Number(amounts[i.id]))
          : 0),
      0,
    ) / 100;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const file = f.get("evidence") as File;
      const evidenceDataUrl = await readFamilyEvidence(file);
      const outcome = commitFinance({
        type: "SUBMIT_FAMILY_BATCH",
        id: uid("pbg"),
        guardianId,
        amount: Number(total),
        allocations: invoices
          .filter((i) => Number(amounts[i.id]) > 0)
          .map((i) => ({ invoiceId: i.id, amount: Number(amounts[i.id]) })),
        reference: String(f.get("reference") ?? ""),
        date: String(f.get("date") ?? ""),
        bank: String(f.get("bank") ?? ""),
        senderName: String(f.get("sender") ?? ""),
        evidenceName: file.name,
        evidenceDataUrl,
      });
      if (!outcome.ok) throw new Error(outcome.error);
      setOpen(false);
      setAmounts({});
      setTotal("");
      notify(
        "Family transfer submitted as one batch",
        "success",
        "Each invoice has a pending allocation. The school must match the full transfer to one bank credit before confirming all allocations together.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-bold text-upwa-navy">
            One transfer for siblings / multiple invoices
          </h4>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Allocate one sample bank transfer across this household’s invoices.
            Allocations must equal the transfer exactly; pending submissions do
            not settle fees.
          </p>
        </div>
        <Button
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          Allocate family transfer
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {batches.map((b) => (
          <div key={b.id} className="rounded-xl border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>
                {b.reference} · {naira(b.amount)}
              </strong>
              <Badge
                tone={
                  b.status === "CONFIRMED"
                    ? "green"
                    : b.status === "REJECTED"
                      ? "red"
                      : "orange"
                }
              >
                {b.status === "PENDING_REVIEW"
                  ? "Whole transfer awaiting review"
                  : b.status}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {b.paymentIds.length} invoice allocation(s) · {b.evidenceName}
            </p>
            {(data.bankSettlements??[]).some(s=>s.targetKey===`batch:${b.id}`&&s.status==='APPROVED') && (()=>{
              const progress=settlementProgress(data,`batch:${b.id}`);
              return <p className="mt-2 text-xs font-semibold text-upwa-navy">School-reviewed bank credits {naira(progress.bank)} · Charge adjustments {naira(progress.charges)} · Still unresolved {naira(progress.remaining)}{!progress.complete?' — invoice allocations remain pending.':''}</p>;
            })()}
            {b.paymentIds.map((id) => {
              const p = data.payments.find((p) => p.id === id),
                i = invoices.find((i) => i.id === p?.invoiceId);
              return (
                <p className="mt-1 text-xs" key={id}>
                  {p
                    ? `${data.students.find((s) => s.id === p.studentId)?.firstName ?? "Pupil"} · ${i?.invoiceNumber ?? p.invoiceId} · ${naira(p.amount)}`
                    : "Allocation requires school review"}
                </p>
              );
            })}
            {b.reviewNote && (
              <p className="mt-2 text-xs">School review: {b.reviewNote}</p>
            )}
          </div>
        ))}
      </div>
      <Modal
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title="Allocate one family transfer"
        subtitle="All linked children’s invoices · demonstration only"
      >
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-semibold">
            Total bank transfer (NGN)
            <input
              type="number"
              min="0.01"
              max="100000000"
              step="0.01"
              required
              className={`${inputClass} mt-1`}
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
          </label>
          <div role="status" className="rounded-xl bg-upwa-blue-50 p-3 text-sm text-upwa-navy">
            <p className="font-semibold">Available to allocate: {naira(availableTotal)}</p>
            <p className="mt-1">The transfer total does not change invoice balances. Enter each child’s share only against fees still available to pay.</p>
            {availableTotal === 0 && <p className="mt-2 font-semibold">No invoice balance is currently available for this household. Allocation fields are disabled to prevent duplicate or excess payments.</p>}
            {pendingTotal > 0 && <p className="mt-2">{naira(pendingTotal)} is already awaiting school review. If this is the same transfer, do not submit it again. For this demonstration, review it in Bursary → Awaiting review (single invoice) or Grouped transfers &amp; cash (family batch). Reject an incorrect claim with a note before submitting corrected allocations.</p>}
            {availableTotal === 0 && <p className="mt-2">Invoices with no outstanding fees cannot receive another payment. To demonstrate a new sibling payment, choose a household with unpaid invoices or have the bursary raise the appropriate new invoices. Do not delete confirmed receipts to free a balance.</p>}
            {Number(total) > availableTotal && <p className="mt-2 font-semibold text-amber-900">The entered transfer exceeds the available invoice balance by {naira(Number(total) - availableTotal)}. Excess payments / advance credit are not supported in this demonstration.</p>}
          </div>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-bold">
              Allocate to invoices
            </legend>
            {invoices.map((i) => {
              const {pending, available, outstanding} = balances.find(row => row.invoice.id === i.id)!;
              const student = data.students.find((s) => s.id === i.studentId);
              return (
                <label
                  key={i.id}
                  className="block rounded-xl border p-3 text-sm"
                >
                  <span className="font-semibold">
                    {student ? fullName(student) : "Pupil"} · {i.invoiceNumber}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    Outstanding {naira(outstanding)} · Awaiting review {naira(pending)} · Available {naira(available)}
                  </span>
                  {available === 0 && <p id={`allocation-reason-${i.id}`} className="mt-2 text-xs text-amber-900">{outstanding <= 0 ? 'No outstanding fees — this invoice is already settled.' : 'The remaining balance is reserved by a payment awaiting review. Review that claim before allocating another transfer.'}</p>}
                  <input
                    aria-describedby={available === 0 ? `allocation-reason-${i.id}` : undefined}
                    aria-label={`Allocate to ${i.invoiceNumber}`}
                    type="number"
                    min="0"
                    max={available}
                    step="0.01"
                    disabled={available <= 0}
                    placeholder="0.00"
                    className={`${inputClass} mt-2`}
                    value={amounts[i.id] ?? ""}
                    onChange={(e) =>
                      setAmounts({ ...amounts, [i.id]: e.target.value })
                    }
                  />
                </label>
              );
            })}
          </fieldset>
          <p
            className={`rounded-lg p-3 text-sm ${cents(Number(total) || 0) === cents(allocated) && allocated > 0 ? "bg-upwa-green-50 text-upwa-green-900" : "bg-amber-50 text-amber-900"}`}
          >
            Allocated {naira(allocated)} · Unallocated{" "}
            {naira((Number(total) || 0) - allocated)}
          </p>
          {(
            [
              ["date", "Transfer date", "date"],
              ["reference", "Bank transaction reference", "text"],
              ["bank", "Sender’s bank", "text"],
              ["sender", "Sender’s full name", "text"],
            ] as const
          ).map(([name, label, type]) => (
            <label key={name} className="block text-sm font-semibold">
              {label}
              <input
                name={name}
                type={type}
                max={
                  type === "date"
                    ? new Date().toISOString().slice(0, 10)
                    : undefined
                }
                maxLength={160}
                required
                className={`${inputClass} mt-1`}
              />
            </label>
          ))}
          <label className="block text-sm font-semibold">
            One sample evidence file for the whole transfer
            <input
              type="file"
              name="evidence"
              required
              accept="application/pdf,image/jpeg,image/png"
              className="mt-2 block w-full text-sm"
            />
          </label>
          <p className="text-xs text-slate-500">
            PDF/JPEG/PNG, up to 350 KB. No real payment is sent. Evidence is
            retained once with this batch in the browser.
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              busy ||
              allocated <= 0 ||
              cents(allocated) !== cents(Number(total))
            }
          >
            {busy ? "Submitting…" : "Submit allocated transfer for review"}
          </Button>
        </form>
      </Modal>
    </Card>
  );
}
