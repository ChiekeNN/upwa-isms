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
const { buildDemoData } = require("../src/app/portal/demo/seed.ts");
const {
  applyDemoFinance,
} = require("../src/app/portal/demo/payment-batches.ts");
const {
  reconciliationSummary,
} = require("../src/app/portal/demo/reconciliation-review.ts");
const now = "2026-11-28T12:00:00Z",
  from = "2026-11-01",
  to = "2026-11-27";
const seeded = buildDemoData(),
  invoice = seeded.invoices[0];
const payment = {
  ...seeded.payments[0],
  id: "p1",
  invoiceId: invoice.id,
  studentId: invoice.studentId,
  paidAt: "2026-11-24",
  status: "CONFIRMED",
  amount: 100,
  reference: "REVIEW-1",
  receiptNumber: "RECEIPT-1",
};
const credit = {
  ...seeded.bankCredits[0],
  id: "c1",
  amount: 100,
  date: "2026-11-25",
  reference: "REVIEW-1",
  status: "MATCHED",
  matchedPaymentId: "p1",
  matchedPaymentIds: ["p1"],
};
const data = {
  ...seeded,
  payments: [payment],
  bankCredits: [credit],
  paymentBatches: [],
  reconciliationReviews: [],
};
const summary = reconciliationSummary(data, from, to);
assert.equal(summary.issues.length, 0);
assert.equal(summary.ledgerTotal, 100);
assert.equal(summary.bankTotal, 100);
const action = {
  type: "RECORD_PERIOD_REVIEW",
  id: "review-1",
  from,
  to,
  reviewer: "ACCOUNTANT",
  decision: "SIGNED_OFF",
  note: "Checked all receipts and bank allocations.",
  expectedSnapshot: summary.snapshot,
};
const original = JSON.stringify(data),
  reviewed = applyDemoFinance(data, action, now);
assert.equal(JSON.stringify(data), original);
assert.equal(reviewed.reconciliationReviews.length, 1);
assert.equal(reviewed.payments, data.payments);
assert.equal(
  reconciliationSummary(reviewed, from, to).snapshot,
  summary.snapshot,
);
assert.throws(() => applyDemoFinance(reviewed, action, now), /already exists/);
assert.throws(
  () => applyDemoFinance(data, { ...action, to: "2026-11-28" }, now),
  /completed days/,
);
assert.throws(
  () => applyDemoFinance(data, { ...action, reviewer: "BURSAR" }, now),
  /independent/,
);
assert.throws(
  () => applyDemoFinance(data, { ...action, note: "short" }, now),
  /review note/,
);
assert.throws(() => reconciliationSummary(data, "2026-02-30", to), /valid/);
const changed = { ...data, payments: [{ ...payment, amount: 101 }] };
assert.notEqual(
  reconciliationSummary(changed, from, to).snapshot,
  summary.snapshot,
);
assert.throws(() => applyDemoFinance(changed, action, now), /changed/);
const unlinked = {
  ...data,
  bankCredits: [
    {
      ...credit,
      status: "UNMATCHED",
      matchedPaymentIds: [],
      matchedPaymentId: null,
    },
  ],
};
const blocked = reconciliationSummary(unlinked, from, to);
assert.ok(blocked.issues.length >= 2);
assert.throws(
  () =>
    applyDemoFinance(
      unlinked,
      { ...action, expectedSnapshot: blocked.snapshot },
      now,
    ),
  /exceptions/,
);
const held = applyDemoFinance(
  unlinked,
  { ...action, decision: "HELD", expectedSnapshot: blocked.snapshot },
  now,
);
assert.equal(held.reconciliationReviews[0].decision, "HELD");
assert.deepEqual(held.reconciliationReviews[0].summary.issues, blocked.issues);
for (const altered of [
  { ...data, payments: [{ ...payment, status: "PENDING_REVIEW" }] },
  { ...data, bankCredits: [credit, { ...credit, id: "c2" }] },
  { ...data, bankCredits: [{ ...credit, amount: 99 }] },
  { ...data, bankCredits: [{ ...credit, date: "2026-11-28" }] },
  { ...data, invoices: [] },
])
  assert.ok(reconciliationSummary(altered, from, to).issues.length);
// React-rendered hold/sign-off workflow and stale source warning.
const React = require("react"),
  R = require("react-test-renderer"),
  { act } = R,
  { DemoContext } = require("../src/app/portal/demo/store.tsx"),
  {
    ReconciliationPeriodReview,
  } = require("../src/app/portal/demo/workspaces/reconciliation-review.tsx");
let live = data,
  renderer;
function render() {
  const element = React.createElement(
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
    React.createElement(ReconciliationPeriodReview),
  );
  if (renderer) renderer.update(element);
  else renderer = R.create(element);
}
const text = (n) =>
  typeof n === "string" ? n : (n?.children ?? []).map(text).join("");
act(render);
act(() =>
  renderer.root
    .findByProps({ "aria-label": "Reconciliation period start" })
    .props.onChange({ target: { value: from } }),
);
act(() =>
  renderer.root
    .findByProps({ "aria-label": "Reconciliation period end" })
    .props.onChange({ target: { value: to } }),
);
act(() =>
  renderer.root
    .findByProps({ "aria-label": "Period review note" })
    .props.onChange({
      target: { value: "Reviewed the sample bank statement and receipts." },
    }),
);
const approve = renderer.root
  .findAllByType("button")
  .find((b) => text(b) === "Sign off demonstration period");
assert.equal(approve.props.disabled, false);
act(() => approve.props.onClick());
assert.equal(live.reconciliationReviews.length, 1);
assert.ok(text(renderer.toJSON()).includes("Source snapshot unchanged"));
live = { ...live, payments: [{ ...payment, amount: 102 }] };
act(render);
assert.ok(text(renderer.toJSON()).includes("re-review required"));
assert.equal(
  renderer.root
    .findAllByType("button")
    .find((b) => text(b) === "Sign off demonstration period").props.disabled,
  true,
);
act(() => renderer.unmount());
assert.ok(
  !fs
    .readFileSync("src/app/portal/demo/workspaces/president.tsx", "utf8")
    .includes("written the way you would say it"),
);
console.log(
  "Period review validation, exception gating, snapshot invalidation, immutable history, simulated roles and React sign-off tests passed.",
);
