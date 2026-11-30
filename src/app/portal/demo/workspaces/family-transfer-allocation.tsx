"use client";
import { FormEvent, useState } from "react";
import { useDemo } from "../store";
import { familyInvoices, invoiceOutstanding } from "../family";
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
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-bold">
              Allocate to invoices
            </legend>
            {invoices.map((i) => {
              const pending = data.payments
                  .filter(
                    (p) =>
                      p.invoiceId === i.id && p.status === "PENDING_REVIEW",
                  )
                  .reduce((sum, p) => sum + p.amount, 0),
                available = Math.max(
                  0,
                  invoiceOutstanding(i, data.payments) - pending,
                ),
                student = data.students.find((s) => s.id === i.studentId);
              return (
                <label
                  key={i.id}
                  className="block rounded-xl border p-3 text-sm"
                >
                  <span className="font-semibold">
                    {student ? fullName(student) : "Pupil"} · {i.invoiceNumber}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    Available {naira(available)} after {naira(pending)} pending
                  </span>
                  <input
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
