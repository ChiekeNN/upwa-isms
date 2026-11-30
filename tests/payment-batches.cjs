const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (m, p) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(p, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    p,
  );
const { buildDemoData } = require("../src/app/portal/demo/seed.ts");
const {
  familyChildren,
  familyInvoices,
  invoiceOutstanding,
} = require("../src/app/portal/demo/family.ts");
const {
  applyDemoFinance,
  cashAvailable,
  linkedPaymentIds,
  paymentLocked,
  batchCandidates,
  migrateCashLinks,
} = require("../src/app/portal/demo/payment-batches.ts");
const { runIntegrityChecks } = require("../src/app/portal/demo/integrity.ts");
const now = "2026-11-28T12:00:00Z";
const seeded = buildDemoData(new Date(now));
const guardian = seeded.guardians.find(
  (g) => familyChildren(seeded, g.id).length >= 2,
);
assert.ok(guardian);
const invoices = familyInvoices(seeded, guardian.id).slice(0, 2);
assert.equal(invoices.length, 2);
let data = { ...seeded, payments: [], bankCredits: [], paymentBatches: [] };
const source = {
  id: "group-test",
  reference: "FAMILY-SPLIT-001",
  date: "2026-11-27",
  bank: "Sample Bank",
  senderName: guardian.fullName,
  evidenceName: "sample.pdf",
  evidenceDataUrl: "data:application/pdf;base64,JVBERi0xLjQ=",
};
const submit = {
  type: "SUBMIT_FAMILY_BATCH",
  ...source,
  guardianId: guardian.id,
  amount: 300.75,
  allocations: [
    { invoiceId: invoices[0].id, amount: 100.25 },
    { invoiceId: invoices[1].id, amount: 200.5 },
  ],
};
const original = JSON.stringify(data);
const pending = applyDemoFinance(data, submit, now);
assert.equal(JSON.stringify(data), original);
assert.equal(pending.payments.length, 2);
assert.equal(pending.paymentBatches.length, 1);
assert.ok(pending.payments.every((p) => p.status === "PENDING_REVIEW"));
assert.equal(
  pending.payments.reduce((s, p) => s + p.amount, 0),
  300.75,
);
assert.equal(
  invoiceOutstanding(invoices[0], pending.payments),
  invoiceOutstanding(invoices[0], []),
);
assert.throws(() => applyDemoFinance(pending, submit, now), /already exists/);
assert.throws(
  () => applyDemoFinance(data, { ...submit, amount: 301 }, now),
  /exactly/,
);
assert.throws(
  () =>
    applyDemoFinance(
      data,
      {
        ...submit,
        allocations: [submit.allocations[0], submit.allocations[0]],
      },
      now,
    ),
  /unique/,
);
const outside = seeded.invoices.find(
  (i) => !familyInvoices(seeded, guardian.id).some((x) => x.id === i.id),
);
assert.throws(
  () =>
    applyDemoFinance(
      data,
      { ...submit, allocations: [{ invoiceId: outside.id, amount: 300.75 }] },
      now,
    ),
  /household/,
);
assert.throws(
  () =>
    applyDemoFinance(
      data,
      {
        ...submit,
        amount: 10000000,
        allocations: [{ invoiceId: invoices[0].id, amount: 10000000 }],
      },
      now,
    ),
  /balance/,
);
assert.throws(
  () => applyDemoFinance(data, { ...submit, date: "2026-02-30" }, now),
  /valid date/,
);
const credit = {
  id: "credit-test",
  date: "2026-11-28",
  reference: "family-split-001",
  amount: 300.75,
  status: "UNMATCHED",
  channel: "BANK_TRANSFER",
  matchedPaymentId: null,
  matchedReceiptNumber: null,
  studentId: null,
  payerName: "Sample",
  bank: "Sample Bank",
  note: "",
};
const withBank = { ...pending, bankCredits: [credit] };
const review = {
  type: "REVIEW_BATCH",
  id: source.id,
  decision: "CONFIRM",
  creditId: credit.id,
  reviewer: "ACCOUNTANT",
  note: "Checked sample evidence and allocations.",
};
assert.throws(
  () => applyDemoFinance(pending, review, now),
  /unused bank credit/,
);
assert.throws(
  () => applyDemoFinance(withBank, { ...review, note: "no" }, now),
  /review note/,
);
assert.throws(
  () => applyDemoFinance(withBank, { ...review, reviewer: "FAMILY" }, now),
  /reviewer/,
);
assert.throws(
  () =>
    applyDemoFinance(
      { ...withBank, bankCredits: [{ ...credit, amount: 300 }] },
      review,
      now,
    ),
  /unused bank credit/,
);
const confirmed = applyDemoFinance(withBank, review, now);
assert.ok(
  confirmed.payments.every(
    (p) => p.status === "CONFIRMED" && p.receiptNumber.startsWith("UPWA/RCPT/"),
  ),
);
assert.equal(confirmed.paymentBatches[0].status, "CONFIRMED");
assert.equal(confirmed.bankCredits.length, 1);
assert.equal(confirmed.bankCredits[0].amount, 300.75);
assert.equal(linkedPaymentIds(confirmed.bankCredits[0]).length, 2);
assert.equal(
  invoiceOutstanding(invoices[0], confirmed.payments),
  invoiceOutstanding(invoices[0], []) - 100.25,
);
assert.equal(confirmed.paymentBatches[0].history.length, 2);
assert.ok(paymentLocked(confirmed, confirmed.payments[0]));
assert.throws(
  () => applyDemoFinance(confirmed, review, now),
  /already been reviewed/,
);
const rejected = applyDemoFinance(
  withBank,
  { ...review, decision: "REJECT" },
  now,
);
assert.ok(rejected.payments.every((p) => p.status === "REJECTED"));
assert.equal(rejected.bankCredits[0].status, "UNMATCHED");
assert.equal(
  rejected.paymentBatches[0].evidenceDataUrl,
  source.evidenceDataUrl,
);
// Cash banking must not create another fee payment or increase collection totals.
const cash = [
  { id: "cash-a", amount: 100.1, paidAt: "2026-11-25" },
  { id: "cash-b", amount: 200.2, paidAt: "2026-11-26" },
].map((p, i) => ({
  ...p,
  invoiceId: invoices[i].id,
  studentId: invoices[i].studentId,
  method: "CASH_BURSARY",
  status: "CONFIRMED",
  reference: p.id,
  receiptNumber: "RCP-" + p.id,
  bank: "Bursary",
  recordedBy: "Bursar",
}));
const cashData = { ...data, payments: cash };
assert.equal(cashAvailable(cashData).length, 2);
const cashAction = {
  type: "CREATE_CASH_BATCH",
  ...source,
  id: "cash-batch",
  reference: "DEPOSIT-001",
  paymentIds: cash.map((p) => p.id),
};
const prepared = applyDemoFinance(cashData, cashAction, now);
assert.equal(prepared.paymentBatches[0].amount, 300.3);
assert.equal(cashAvailable(prepared).length, 0);
assert.equal(prepared.payments.length, cash.length);
assert.deepEqual(prepared.payments, cash);
assert.throws(
  () =>
    applyDemoFinance(
      prepared,
      { ...cashAction, id: "cash-batch-2", reference: "DIFFERENT" },
      now,
    ),
  /cannot be reused/,
);
const cashBank = {
  ...prepared,
  bankCredits: [
    { ...credit, id: "cash-credit", reference: "DEPOSIT-001", amount: 300.3 },
  ],
};
const cashReview = { ...review, id: "cash-batch", creditId: "cash-credit" };
assert.throws(
  () => applyDemoFinance(cashBank, { ...cashReview, reviewer: "BURSAR" }, now),
  /different/,
);
const cashConfirmed = applyDemoFinance(cashBank, cashReview, now);
assert.deepEqual(cashConfirmed.payments, cash);
assert.equal(cashConfirmed.bankCredits[0].channel, "CASH_DEPOSIT");
assert.equal(cashConfirmed.bankCredits[0].amount, 300.3);
assert.equal(cashConfirmed.bankCredits[0].matchedPaymentIds.length, 2);
assert.equal(cashAvailable(cashConfirmed).length, 0);
const cashRejected = applyDemoFinance(
  prepared,
  { ...cashReview, decision: "REJECT" },
  now,
);
assert.equal(cashAvailable(cashRejected).length, 2);
assert.deepEqual(cashRejected.payments, cash);
const checks = runIntegrityChecks(cashConfirmed, new Date(now));
assert.ok(checks.findings.some((f) => f.code === "CASH_BANKED_LATE"));
assert.ok(!checks.findings.some((f) => f.code === "CASH_UNBANKED"));
// Seeded daily aggregate deposits preserve every covered receipt, including old snapshots.
const legacy = {
  ...seeded,
  bankCredits: seeded.bankCredits.map((c) => {
    const copy = { ...c };
    if (c.id.startsWith("bnk-cash-")) delete copy.matchedPaymentIds;
    return copy;
  }),
};
const upgraded = migrateCashLinks(legacy);
assert.equal(migrateCashLinks(upgraded), upgraded);
assert.ok(
  upgraded.bankCredits
    .filter((c) => c.id.startsWith("bnk-cash-"))
    .every((c) => c.matchedPaymentIds?.length),
);
assert.equal(cashAvailable(upgraded).length, cashAvailable(seeded).length);
assert.equal(batchCandidates(confirmed, confirmed.paymentBatches[0]).length, 0);
console.log(
  "Sibling allocations, exact totals, isolation, atomic review, rejection history, duplicate protection, cash no-double-counting and legacy cash-link tests passed.",
);
