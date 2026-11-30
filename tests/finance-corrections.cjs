const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
for (const ext of [".ts", ".tsx"])
  require.extensions[ext] = (m, p) =>
    m._compile(
      ts.transpileModule(fs.readFileSync(p, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
        },
      }).outputText,
      p,
    );
const { buildDemoData } = require("../src/app/portal/demo/seed.ts"),
  {
    applyDemoFinance,
    paymentLocked,
    cashAvailable,
  } = require("../src/app/portal/demo/payment-batches.ts"),
  {
    correctionScope,
  } = require("../src/app/portal/demo/finance-corrections.ts"),
  {
    reconciliationSummary,
  } = require("../src/app/portal/demo/reconciliation-review.ts"),
  { invoiceOutstanding } = require("../src/app/portal/demo/family.ts");
const now = "2026-11-28T12:00:00Z",
  seed = buildDemoData(),
  invoice = seed.invoices[0];
const p = {
  ...seed.payments[0],
  id: "receipt-one",
  invoiceId: invoice.id,
  studentId: invoice.studentId,
  paidAt: "2026-11-20",
  amount: 100,
  status: "CONFIRMED",
  reference: "REF-ONE",
  receiptNumber: "RCP-ONE",
  batchId: undefined,
};
const credit = {
  ...seed.bankCredits[0],
  id: "credit-one",
  date: "2026-11-21",
  amount: 100,
  status: "MATCHED",
  reference: p.reference,
  matchedPaymentId: p.id,
  matchedPaymentIds: [p.id],
};
const data = {
  ...seed,
  payments: [p],
  bankCredits: [credit],
  paymentBatches: [],
  financeCorrections: [],
  reconciliationReviews: [],
};
const request = {
  type: "REQUEST_CORRECTION",
  id: "fix-one",
  paymentId: p.id,
  kind: "UNMATCH",
  reason: "Incorrect bank credit was selected.",
};
const original = JSON.stringify(data),
  pending = applyDemoFinance(data, request, now);
assert.equal(JSON.stringify(data), original);
assert.equal(pending.payments, data.payments);
assert.equal(pending.bankCredits, data.bankCredits);
assert.equal(pending.financeCorrections[0].status, "PENDING_REVIEW");
assert.ok(paymentLocked(pending, p));
assert.ok(
  reconciliationSummary(pending, "2026-11-01", "2026-11-27").issues.some((i) =>
    i.includes("Pending correction"),
  ),
);
assert.throws(
  () => applyDemoFinance(pending, { ...request, id: "second" }, now),
  /already awaiting/,
);
const review = {
  type: "REVIEW_CORRECTION",
  id: "fix-one",
  decision: "APPROVE",
  reviewer: "ACCOUNTANT",
  note: "Checked original statement; remove the incorrect link.",
};
assert.throws(
  () => applyDemoFinance(pending, { ...review, reviewer: "BURSAR" }, now),
  /different/,
);
assert.throws(
  () =>
    applyDemoFinance(
      { ...pending, payments: [{ ...p, amount: 101 }] },
      review,
      now,
    ),
  /changed/,
);
const rejected = applyDemoFinance(
  pending,
  { ...review, decision: "REJECT" },
  now,
);
assert.equal(rejected.bankCredits, data.bankCredits);
assert.equal(rejected.payments, data.payments);
const fixed = applyDemoFinance(pending, review, now);
assert.equal(fixed.bankCredits[0].status, "UNMATCHED");
assert.equal(fixed.bankCredits[0].amount, 100);
assert.equal(fixed.bankCredits[0].matchedPaymentId, null);
assert.deepEqual(fixed.payments, data.payments);
assert.equal(fixed.financeCorrections[0].status, "APPROVED");
assert.equal(
  JSON.parse(fixed.financeCorrections[0].sourceSnapshot).credits[0]
    .matchedPaymentId,
  p.id,
);
assert.throws(() => applyDemoFinance(fixed, review, now), /already reviewed/);
// Full connected cash group reverses atomically, without removing bank money.
const p2 = {
  ...p,
  id: "receipt-two",
  receiptNumber: "RCP-TWO",
  amount: 200,
  reference: "REF-TWO",
};
const group = {
  ...data,
  payments: [
    { ...p, method: "CASH_BURSARY" },
    { ...p2, method: "CASH_BURSARY" },
  ],
  bankCredits: [
    {
      ...credit,
      amount: 300,
      channel: "CASH_DEPOSIT",
      matchedPaymentIds: [p.id, p2.id],
    },
  ],
};
assert.equal(correctionScope(group, p.id).paymentIds.length, 2);
assert.throws(() => applyDemoFinance(group, request, now), /standalone/);
const groupPending = applyDemoFinance(
    group,
    { ...request, kind: "REVERSE" },
    now,
  ),
  reversed = applyDemoFinance(groupPending, review, now);
assert.ok(reversed.payments.every((p) => p.status === "REVERSED"));
assert.equal(reversed.payments[0].receiptNumber, p.receiptNumber);
assert.equal(reversed.bankCredits[0].amount, 300);
assert.equal(reversed.bankCredits[0].status, "UNMATCHED");
assert.equal(cashAvailable(reversed).length, 0);
assert.ok(paymentLocked(reversed, reversed.payments[0]));
assert.equal(
  invoiceOutstanding(invoice, reversed.payments),
  invoiceOutstanding(invoice, []),
);
assert.throws(
  () =>
    applyDemoFinance(
      reversed,
      { ...request, id: "again", kind: "REVERSE" },
      now,
    ),
  /confirmed/,
);
// Approved family batch retains evidence/history but its fee allocations reverse.
const batch = {
  id: "family-batch",
  kind: "FAMILY_TRANSFER",
  paymentIds: [p.id, p2.id],
  amount: 300,
  reference: "GROUP",
  date: "2026-11-20",
  status: "CONFIRMED",
  createdBy: "FAMILY",
  createdAt: now,
  history: [],
  evidenceDataUrl: "original-evidence",
  evidenceName: "sample.pdf",
  bank: "Sample",
  senderName: "Family",
};
const family = {
  ...group,
  payments: [
    { ...p, batchId: batch.id },
    { ...p2, batchId: batch.id },
  ],
  paymentBatches: [batch],
};
const familyReversed = applyDemoFinance(
  applyDemoFinance(family, { ...request, kind: "REVERSE" }, now),
  review,
  now,
);
assert.equal(familyReversed.paymentBatches[0].status, "REVERSED");
assert.equal(
  familyReversed.paymentBatches[0].evidenceDataUrl,
  "original-evidence",
);
assert.equal(
  familyReversed.paymentBatches[0].history[0].action,
  "RECEIPTS_REVERSED",
);
// Prior period source snapshots are invalidated even by a pending correction.
assert.notEqual(
  reconciliationSummary(data, "2026-11-01", "2026-11-27").snapshot,
  reconciliationSummary(pending, "2026-11-01", "2026-11-27").snapshot,
);
// Render the actual request/review controls through approval.
const React = require("react"),
  R = require("react-test-renderer"),
  { act } = R,
  { DemoContext } = require("../src/app/portal/demo/store.tsx"),
  {
    FinanceCorrectionsWorkspace,
  } = require("../src/app/portal/demo/workspaces/finance-corrections.tsx");
let live = data,
  renderer;
function render() {
  const n = React.createElement(
    DemoContext.Provider,
    {
      value: {
        data: live,
        notify() {},
        commitFinance(a) {
          try {
            live = applyDemoFinance(live, a, now);
            render();
            return { ok: true };
          } catch (e) {
            return { ok: false, error: e.message };
          }
        },
      },
    },
    React.createElement(FinanceCorrectionsWorkspace),
  );
  if (renderer) renderer.update(n);
  else renderer = R.create(n);
}
const text = (n) =>
  typeof n === "string" ? n : (n?.children ?? []).map(text).join("");
act(render);
act(() =>
  renderer.root
    .findByProps({ "aria-label": "Correction receipt" })
    .props.onChange({ target: { value: p.id } }),
);
act(() =>
  renderer.root
    .findByProps({ "aria-label": "Correction reason" })
    .props.onChange({ target: { value: request.reason } }),
);
act(() =>
  renderer.root
    .findAllByType("button")
    .find((b) => text(b) === "Submit correction for review")
    .props.onClick(),
);
assert.equal(live.financeCorrections.length, 1);
const id = live.financeCorrections[0].id;
act(() =>
  renderer.root
    .findByProps({ "aria-label": `Correction note ${id}` })
    .props.onChange({ target: { value: review.note } }),
);
act(() =>
  renderer.root
    .findAllByType("button")
    .find((b) => text(b) === "Approve correction")
    .props.onClick(),
);
assert.equal(live.financeCorrections[0].status, "APPROVED");
assert.equal(live.bankCredits[0].status, "UNMATCHED");
act(() => renderer.unmount());
console.log(
  "Correction requests, immutable originals, independent review, stale protection, whole-group reversal, cash/balance invariants and React workflow tests passed.",
);
