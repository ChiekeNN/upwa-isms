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
    settlementProgress,
    validCompletedSettlement,
  } = require("../src/app/portal/demo/bank-settlements.ts"),
  {
    reconciliationSummary,
  } = require("../src/app/portal/demo/reconciliation-review.ts"),
  {
    invoiceOutstanding,
    familyChildren,
    familyInvoices,
  } = require("../src/app/portal/demo/family.ts");
const now = "2026-11-28T12:00:00Z",
  seed = buildDemoData(),
  invoice = seed.invoices[0];
const payment = {
  ...seed.payments[0],
  id: "net-receipt",
  invoiceId: invoice.id,
  studentId: invoice.studentId,
  paidAt: "2026-11-20",
  amount: 100000,
  status: "CONFIRMED",
  reference: "GROSS-100K",
  receiptNumber: "RCP-NET",
  batchId: undefined,
};
const credit = (id, amount) => ({
  ...seed.bankCredits[0],
  id,
  amount,
  date: "2026-11-21",
  reference: id,
  status: "UNMATCHED",
  matchedPaymentId: null,
  matchedPaymentIds: [],
  matchedBatchId: undefined,
  settlementKey: undefined,
});
const data = {
  ...seed,
  payments: [payment],
  bankCredits: [credit("NET-99950", 99950)],
  paymentBatches: [],
  financeCorrections: [],
  bankSettlements: [],
  reconciliationReviews: [],
};
const proposal = {
  type: "PROPOSE_SETTLEMENT",
  id: "settle-1",
  targetKey: "payment:net-receipt",
  creditIds: ["NET-99950"],
  charge: 50,
  reason: "Reference differs; statement confirms a fifty naira charge.",
  evidenceName: "sample.pdf",
  evidenceDataUrl: "data:application/pdf;base64,JVBERi0xLjQ=",
};
const review = {
  type: "REVIEW_SETTLEMENT",
  id: "settle-1",
  decision: "APPROVE",
  reviewer: "ACCOUNTANT",
  note: "Checked sample evidence, references and bank charge.",
};
const original = JSON.stringify(data),
  pending = applyDemoFinance(data, proposal, now);
assert.equal(JSON.stringify(data), original);
assert.equal(pending.payments, data.payments);
assert.equal(pending.bankCredits, data.bankCredits);
assert.ok(paymentLocked(pending, payment));
assert.throws(
  () => applyDemoFinance(pending, { ...proposal, id: "duplicate" }, now),
  /existing proposal/,
);
assert.throws(
  () => applyDemoFinance(data, { ...proposal, charge: 51 }, now),
  /exceed/,
);
assert.throws(
  () => applyDemoFinance(data, { ...proposal, charge: -1 }, now),
  /non-negative/,
);
assert.throws(
  () => applyDemoFinance(data, { ...proposal, charge: 0.001 }, now),
  /two decimal/,
);
assert.throws(
  () =>
    applyDemoFinance(
      data,
      { ...proposal, creditIds: ["NET-99950", "NET-99950"] },
      now,
    ),
  /distinct/,
);
assert.throws(
  () => applyDemoFinance(pending, { ...review, reviewer: "BURSAR" }, now),
  /independent/,
);
assert.throws(
  () =>
    applyDemoFinance(
      { ...pending, bankCredits: [{ ...data.bankCredits[0], amount: 99949 }] },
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
const complete = applyDemoFinance(pending, review, now);
assert.equal(complete.payments, data.payments);
assert.equal(complete.bankCredits[0].amount, 99950);
assert.equal(complete.bankCredits[0].status, "MATCHED");
assert.equal(complete.bankSettlements[0].charge, 50);
assert.ok(validCompletedSettlement(complete, proposal.targetKey));
assert.equal(complete.expenses, data.expenses);
assert.equal(
  reconciliationSummary(complete, "2026-11-01", "2026-11-28").issues.length,
  0,
);
assert.equal(
  reconciliationSummary(complete, "2026-11-01", "2026-11-28").bankCharges,
  50,
);
assert.throws(
  () => applyDemoFinance(complete, { ...proposal, id: "again" }, now),
  /fully reconciled/,
);
assert.throws(
  () => applyDemoFinance(complete, review, now),
  /already reviewed/,
);
// Partial standalone: fee income unchanged; remaining bank balance stays visible.
const split = {
  ...data,
  bankCredits: [credit("PART-A", 40000), credit("PART-B", 59950)],
};
const partial = applyDemoFinance(
  applyDemoFinance(
    split,
    { ...proposal, creditIds: ["PART-A"], charge: 0 },
    now,
  ),
  review,
  now,
);
assert.equal(settlementProgress(partial, proposal.targetKey).remaining, 60000);
assert.equal(partial.bankCredits[0].status, "PART_MATCHED");
assert.equal(partial.payments, data.payments);
assert.ok(
  reconciliationSummary(partial, "2026-11-01", "2026-11-28").issues.length > 0,
);
assert.throws(
  () =>
    applyDemoFinance(
      partial,
      {
        type: "REQUEST_CORRECTION",
        id: "fix",
        paymentId: payment.id,
        kind: "REVERSE",
        reason: "Try reversing a partial settlement.",
      },
      now,
    ),
  /partial settlement/,
);
const final = applyDemoFinance(
  applyDemoFinance(
    partial,
    { ...proposal, id: "settle-2", creditIds: ["PART-B"], charge: 50 },
    now,
  ),
  { ...review, id: "settle-2" },
  now,
);
assert.ok(validCompletedSettlement(final, proposal.targetKey));
assert.equal(final.bankCredits.length, 2);
assert.ok(final.bankCredits.every((c) => c.status === "MATCHED"));
assert.equal(
  reconciliationSummary(final, "2026-11-01", "2026-11-28").issues.length,
  0,
);
const release = applyDemoFinance(
  partial,
  {
    type: "RELEASE_PARTIAL_SETTLEMENT",
    targetKey: proposal.targetKey,
    reviewer: "PRESIDENT",
    note: "Release the reserved credits for corrected allocation.",
  },
  now,
);
assert.equal(release.bankCredits[0].status, "UNMATCHED");
assert.equal(release.bankSettlements[0].status, "REVERSED");
assert.ok(release.bankSettlements[0].reviewNote);
assert.ok(release.bankSettlements[0].releaseNote);
assert.equal(release.payments, data.payments);
// Full settlement reversal integrates with the existing grouped correction path.
const reversed = applyDemoFinance(
  applyDemoFinance(
    final,
    {
      type: "REQUEST_CORRECTION",
      id: "reverse",
      paymentId: payment.id,
      kind: "REVERSE",
      reason: "Original fee posting was made in error.",
    },
    now,
  ),
  {
    type: "REVIEW_CORRECTION",
    id: "reverse",
    decision: "APPROVE",
    reviewer: "ACCOUNTANT",
    note: "Reviewed and approved full source posting reversal.",
  },
  now,
);
assert.ok(reversed.bankSettlements.every((s) => s.status === "REVERSED"));
assert.ok(
  reversed.bankCredits.every(
    (c) => c.status === "UNMATCHED" && !c.settlementKey,
  ),
);
assert.equal(reversed.payments[0].status, "REVERSED");
// Sibling transfer: all invoice allocations stay pending until the whole net+charge is covered.
const guardian = seed.guardians.find(
    (g) => familyChildren(seed, g.id).length >= 2,
  ),
  invoices = familyInvoices(seed, guardian.id).slice(0, 2);
let family = {
  ...seed,
  payments: [],
  bankCredits: [credit("FAMILY-A", 100), credit("FAMILY-B", 199.5)],
  paymentBatches: [],
  bankSettlements: [],
  financeCorrections: [],
  reconciliationReviews: [],
};
family = applyDemoFinance(
  family,
  {
    type: "SUBMIT_FAMILY_BATCH",
    id: "family-split",
    guardianId: guardian.id,
    amount: 300,
    allocations: invoices.map((i, index) => ({
      invoiceId: i.id,
      amount: index ? 200 : 100,
    })),
    reference: "FAMILY-300",
    date: "2026-11-20",
    bank: "Sample",
    senderName: "Sample Family",
    evidenceName: proposal.evidenceName,
    evidenceDataUrl: proposal.evidenceDataUrl,
  },
  now,
);
const fp = {
  ...proposal,
  targetKey: "batch:family-split",
  creditIds: ["FAMILY-A"],
  charge: 0,
};
family = applyDemoFinance(applyDemoFinance(family, fp, now), review, now);
assert.ok(family.payments.every((p) => p.status === "PENDING_REVIEW"));
assert.equal(
  invoiceOutstanding(invoices[0], family.payments),
  invoiceOutstanding(invoices[0], []),
);
assert.equal(settlementProgress(family, fp.targetKey).remaining, 200);
assert.throws(
  () =>
    applyDemoFinance(
      family,
      {
        type: "REVIEW_BATCH",
        id: "family-split",
        decision: "REJECT",
        reviewer: "ACCOUNTANT",
        note: "Should use split matching workflow.",
      },
      now,
    ),
  /split\/charge/,
);
family = applyDemoFinance(
  applyDemoFinance(
    family,
    { ...fp, id: "settle-final", creditIds: ["FAMILY-B"], charge: 0.5 },
    now,
  ),
  { ...review, id: "settle-final" },
  now,
);
assert.ok(family.payments.every((p) => p.status === "CONFIRMED"));
assert.ok(validCompletedSettlement(family, fp.targetKey));
assert.equal(family.bankCredits.length, 2);
assert.ok(!family.bankCredits.some((c) => c.id.startsWith("virtual-")));
assert.equal(family.paymentBatches[0].matchedBankCreditId, "FAMILY-B");
assert.equal(
  reconciliationSummary(family, "2026-11-01", "2026-11-28").issues.length,
  0,
);
// Cash deposits use the same split logic without creating additional fee income.
let cash = {
  ...data,
  payments: [{ ...payment, method: "CASH_BURSARY" }],
  bankCredits: [credit("CASH-A", 40000), credit("CASH-B", 59950)],
};
cash = applyDemoFinance(
  cash,
  {
    type: "CREATE_CASH_BATCH",
    id: "cash-split",
    paymentIds: [payment.id],
    reference: "CASH-DEPOSIT",
    date: "2026-11-20",
    bank: "Sample",
    senderName: "Sample Depositor",
    evidenceName: proposal.evidenceName,
    evidenceDataUrl: proposal.evidenceDataUrl,
  },
  now,
);
const cashReceipts = cash.payments;
cash = applyDemoFinance(
  applyDemoFinance(
    cash,
    {
      ...proposal,
      targetKey: "batch:cash-split",
      creditIds: ["CASH-A", "CASH-B"],
    },
    now,
  ),
  review,
  now,
);
assert.deepEqual(cash.payments, cashReceipts);
assert.equal(cash.payments.length, 1);
assert.ok(
  cash.bankCredits.every(
    (c) => c.channel === "CASH_DEPOSIT" && c.status === "MATCHED",
  ),
);
assert.equal(cashAvailable(cash).length, 0);
assert.equal(
  reconciliationSummary(cash, "2026-11-01", "2026-11-28").issues.length,
  0,
);
assert.throws(
  () =>
    applyDemoFinance(
      {
        ...data,
        bankCredits: [{ ...data.bankCredits[0], date: "2026-02-30" }],
      },
      proposal,
      now,
    ),
  /unused unmatched/,
);
assert.throws(
  () =>
    applyDemoFinance(
      {
        ...data,
        bankCredits: [{ ...data.bankCredits[0], date: "2026-11-29" }],
      },
      proposal,
      now,
    ),
  /unused unmatched/,
);
assert.ok(
  !validCompletedSettlement(
    {
      ...final,
      bankSettlements: final.bankSettlements.map((s) => ({
        ...s,
        charge: s.charge + 1,
      })),
    },
    proposal.targetKey,
  ),
);
assert.notEqual(
  reconciliationSummary(data, "2026-11-01", "2026-11-28").snapshot,
  reconciliationSummary(pending, "2026-11-01", "2026-11-28").snapshot,
);
// React-rendered form -> evidence -> independent review -> charge match.
const React = require("react"),
  R = require("react-test-renderer"),
  { act } = R,
  { DemoContext } = require("../src/app/portal/demo/store.tsx"),
  {
    BankSettlementsWorkspace,
  } = require("../src/app/portal/demo/workspaces/bank-settlements.tsx");
global.FormData = class {
  constructor(f) {
    this.f = f.fields;
  }
  get(k) {
    return this.f[k] ?? null;
  }
};
global.FileReader = class {
  readAsDataURL() {
    this.result = proposal.evidenceDataUrl;
    queueMicrotask(() => this.onload());
  }
};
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
    React.createElement(BankSettlementsWorkspace),
  );
  if (renderer) renderer.update(n);
  else renderer = R.create(n);
}
const text = (n) =>
  typeof n === "string" ? n : (n?.children ?? []).map(text).join("");
(async () => {
  act(render);
  act(() =>
    renderer.root
      .findByProps({ "aria-label": "Settlement target" })
      .props.onChange({ target: { value: proposal.targetKey } }),
  );
  act(() =>
    renderer.root
      .findByProps({ "aria-label": "Settlement credit NET-99950" })
      .props.onChange({ target: { checked: true } }),
  );
  act(() =>
    renderer.root
      .findByProps({ "aria-label": "Settlement charge" })
      .props.onChange({ target: { value: "50" } }),
  );
  act(() =>
    renderer.root
      .findByProps({ "aria-label": "Settlement reason" })
      .props.onChange({ target: { value: proposal.reason } }),
  );
  await act(async () => {
    await renderer.root
      .findByType("form")
      .props.onSubmit({
        preventDefault() {},
        currentTarget: {
          fields: {
            evidence: new File(["%PDF-1.4 Sample"], "sample.pdf", {
              type: "application/pdf",
            }),
          },
        },
      });
  });
  assert.equal(live.bankSettlements.length, 1);
  const id = live.bankSettlements[0].id;
  act(() =>
    renderer.root
      .findByProps({ "aria-label": `Settlement note ${id}` })
      .props.onChange({ target: { value: review.note } }),
  );
  act(() =>
    renderer.root
      .findAllByType("button")
      .find((b) => text(b) === "Approve settlement proposal")
      .props.onClick(),
  );
  assert.equal(live.bankCredits[0].status, "MATCHED");
  assert.ok(text(renderer.toJSON()).includes("Fully reconciled"));
  act(() => renderer.unmount());
  console.log(
    "Net charge, partial credits, stale/duplicate guards, release history, family atomic completion, correction integration, period checks and React settlement tests passed.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
