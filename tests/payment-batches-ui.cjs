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
const React = require("react"),
  Renderer = require("react-test-renderer"),
  { act } = Renderer;
const { DemoContext } = require("../src/app/portal/demo/store.tsx");
const { buildDemoData } = require("../src/app/portal/demo/seed.ts");
const {
  familyChildren,
  familyInvoices,
} = require("../src/app/portal/demo/family.ts");
const {
  applyDemoFinance,
} = require("../src/app/portal/demo/payment-batches.ts");
const {
  FamilyTransferAllocation,
} = require("../src/app/portal/demo/workspaces/family-transfer-allocation.tsx");
const {
  PaymentBatchesWorkspace,
} = require("../src/app/portal/demo/workspaces/payment-batches.tsx");
global.document = {
  addEventListener() {},
  removeEventListener() {},
  body: { style: { overflow: "" } },
};
global.FileReader = class {
  readAsDataURL() {
    this.result = "data:application/pdf;base64,JVBERi0xLjQ=";
    queueMicrotask(() => this.onload());
  }
};
global.FormData = class {
  constructor(form) {
    this.fields = form.fields;
  }
  get(key) {
    return this.fields[key] ?? null;
  }
};
let data = {
    ...buildDemoData(),
    payments: [],
    bankCredits: [],
    paymentBatches: [],
  },
  renderer,
  mode = "family";
const guardian = data.guardians.find(
    (g) => familyChildren(data, g.id).length >= 2,
  ),
  invoices = familyInvoices(data, guardian.id).slice(0, 2);
let latestOutcome;
function render() {
  rendererValue = {
    data,
    notify() {},
    commitFinance(action) {
      try {
        data = applyDemoFinance(data, action);
        latestOutcome = { ok: true };
        render();
        return latestOutcome;
      } catch (e) {
        latestOutcome = { ok: false, error: e.message };
        return latestOutcome;
      }
    },
  };
  const node = React.createElement(
    DemoContext.Provider,
    { value: rendererValue },
    mode === "family"
      ? React.createElement(FamilyTransferAllocation, {
          guardianId: guardian.id,
        })
      : React.createElement(PaymentBatchesWorkspace),
  );
  if (renderer) renderer.update(node);
  else renderer = Renderer.create(node);
}
const text = (node) =>
  typeof node === "string" ? node : (node?.children ?? []).map(text).join("");
const button = (label) =>
  renderer.root.findAllByType("button").find((b) => text(b) === label);
function click(label) {
  const b = button(label);
  assert.ok(b, label);
  act(() => b.props.onClick());
}
(async () => {
  act(render);
  click("Allocate family transfer");
  const amountInputs = renderer.root
    .findAllByType("input")
    .filter((i) => i.props.type === "number");
  act(() => amountInputs[0].props.onChange({ target: { value: "300" } }));
  for (const [index, i] of invoices.entries()) {
    const input = renderer.root
      .findAllByType("input")
      .find((n) => n.props["aria-label"] === `Allocate to ${i.invoiceNumber}`);
    act(() =>
      input.props.onChange({ target: { value: index ? "200" : "100" } }),
    );
  }
  assert.equal(
    button("Submit allocated transfer for review").props.disabled,
    false,
  );
  const evidence = new File(["%PDF-1.4 Sample"], "transfer.pdf", {
    type: "application/pdf",
  });
  await act(async () => {
    await renderer.root
      .findAllByType("form").at(-1)
      .props.onSubmit({
        preventDefault() {},
        currentTarget: {
          fields: {
            reference: "SIBLING-UI-001",
            date: new Date().toISOString().slice(0, 10),
            bank: "Sample Bank",
            sender: guardian.fullName,
            evidence,
          },
        },
      });
  });
  assert.ok(latestOutcome.ok);
  assert.equal(data.paymentBatches.length, 1);
  assert.equal(data.payments.length, 2);
  assert.ok(data.payments.every((p) => p.status === "PENDING_REVIEW"));
  assert.ok(text(renderer.toJSON()).includes("Whole transfer awaiting review"));
  const b = data.paymentBatches[0];
  data = {
    ...data,
    bankCredits: [
      {
        id: "bank-ui",
        date: b.date,
        reference: b.reference,
        amount: 300,
        channel: "BANK_TRANSFER",
        status: "UNMATCHED",
        matchedPaymentId: null,
        matchedReceiptNumber: null,
        studentId: null,
        payerName: "Sample",
        bank: "Sample Bank",
        note: "",
      },
    ],
  };
  mode = "school";
  act(render);
  const credit = renderer.root.findByProps({
    "aria-label": `Bank credit for ${b.reference}`,
  });
  act(() => credit.props.onChange({ target: { value: "bank-ui" } }));
  const note = renderer.root.findByProps({
    "aria-label": `Review note for ${b.reference}`,
  });
  act(() =>
    note.props.onChange({
      target: { value: "Checked all allocations and bank sample." },
    }),
  );
  click("Confirm whole batch");
  assert.ok(latestOutcome.ok);
  assert.ok(data.payments.every((p) => p.status === "CONFIRMED"));
  assert.equal(data.bankCredits[0].matchedPaymentIds.length, 2);
  assert.equal(data.bankCredits.length, 1);
  // Reproduce the reported household: one invoice reserved by a pending
  // claim, the other settled. Explain disabled allocations without overpaying.
  const saved = data;
  data = {...data, payments: invoices.map((invoice,index)=>({...data.payments[index], invoiceId:invoice.id,studentId:invoice.studentId,amount:invoice.items.reduce((sum,item)=>sum+item.amount,0),status:index?'CONFIRMED':'PENDING_REVIEW'}))};
  mode='family';act(render);click('Allocate family transfer');
  assert.ok(text(renderer.toJSON()).includes('No invoice balance is currently available'));
  assert.ok(text(renderer.toJSON()).includes('already awaiting school review'));
  assert.ok(text(renderer.toJSON()).includes('this invoice is already settled'));
  const allocationFields=renderer.root.findAllByType('input').filter(i=>i.props['aria-label']?.startsWith('Allocate to '));
  assert.ok(allocationFields.length>=2);assert.ok(allocationFields.every(i=>i.props.disabled&&i.props['aria-describedby']));
  const totalField=renderer.root.findAllByType('input').find(i=>i.props.type==='number'&&!i.props['aria-label']);
  act(()=>totalField.props.onChange({target:{value:'300000'}}));
  assert.ok(text(renderer.toJSON()).includes('exceeds the available invoice balance'));
  assert.equal(button('Submit allocated transfer for review').props.disabled,true);
  data=saved;mode='school';act(render);
  // Cash preparation and review: changing role is visible; the preparer cannot approve.
  const cash = data.payments.map((p, i) => ({
    ...p,
    id: "cash-ui-" + i,
    batchId: undefined,
    method: "CASH_BURSARY",
    reference: "cashref-" + i,
    amount: i ? 200 : 100,
  }));
  data = { ...data, paymentBatches: [], payments: cash, bankCredits: [] };
  act(render);
  click("Prepare cash deposit batch");
  for (const checkbox of renderer.root
    .findAllByType("input")
    .filter((i) => i.props.type === "checkbox"))
    act(() => checkbox.props.onChange({ target: { checked: true } }));
  await act(async () => {
    await renderer.root
      .findAllByType("form").at(-1)
      .props.onSubmit({
        preventDefault() {},
        currentTarget: {
          fields: {
            reference: "CASH-UI-001",
            date: new Date().toISOString().slice(0, 10),
            bank: "Sample Bank",
            sender: "Sample Depositor",
            evidence,
          },
        },
      });
  });
  assert.ok(latestOutcome.ok);
  assert.deepEqual(data.payments, cash);
  assert.equal(data.paymentBatches[0].amount, 300);
  const cashBatch = data.paymentBatches[0];
  data = {
    ...data,
    bankCredits: [
      {
        id: "cash-bank-ui",
        date: cashBatch.date,
        reference: cashBatch.reference,
        amount: 300,
        channel: "BANK_TRANSFER",
        status: "UNMATCHED",
        matchedPaymentId: null,
        matchedReceiptNumber: null,
        studentId: null,
        payerName: "Sample",
        bank: "Sample Bank",
        note: "",
      },
    ],
  };
  act(render);
  const reviewer = renderer.root.findByProps({
    "aria-label": `Reviewer for ${cashBatch.reference}`,
  });
  assert.ok(
    !reviewer.findAllByType("option").some((o) => o.props.value === "BURSAR"),
  );
  act(() =>
    renderer.root
      .findByProps({ "aria-label": `Bank credit for ${cashBatch.reference}` })
      .props.onChange({ target: { value: "cash-bank-ui" } }),
  );
  act(() =>
    renderer.root
      .findByProps({ "aria-label": `Review note for ${cashBatch.reference}` })
      .props.onChange({
        target: { value: "Independent cash slip and bank check." },
      }),
  );
  click("Confirm whole batch");
  assert.ok(latestOutcome.ok);
  assert.deepEqual(data.payments, cash);
  assert.equal(data.bankCredits[0].channel, "CASH_DEPOSIT");
  assert.equal(data.bankCredits[0].matchedPaymentIds.length, 2);
  act(() => renderer.unmount());
  // Exercise the real provider: CSV replacement and two submissions in the
  // same React event must see each other's latest state, never overwrite it.
  const {DemoProvider,useDemo}=require('../src/app/portal/demo/store.tsx');
  global.window={localStorage:{getItem(){return null;},setItem(){}}};
  let store,provider;
  function Probe(){store=useDemo();return null;}
  act(()=>{provider=Renderer.create(React.createElement(DemoProvider,null,React.createElement(Probe)));});
  let first,second;
  act(()=>{
    store.replaceAll('payments',cash);
    store.replaceAll('bankCredits',[]);
    store.replaceAll('paymentBatches',[]);
    first=store.commitFinance({type:'CREATE_CASH_BATCH',id:'provider-cash-1',paymentIds:cash.map(p=>p.id),reference:'PROVIDER-CASH-1',date:new Date().toISOString().slice(0,10),bank:'Sample',senderName:'Sample',evidenceName:'sample.pdf',evidenceDataUrl:'data:application/pdf;base64,JVBERi0xLjQ='});
    second=store.commitFinance({type:'CREATE_CASH_BATCH',id:'provider-cash-2',paymentIds:cash.map(p=>p.id),reference:'PROVIDER-CASH-2',date:new Date().toISOString().slice(0,10),bank:'Sample',senderName:'Sample',evidenceName:'sample.pdf',evidenceDataUrl:'data:application/pdf;base64,JVBERi0xLjQ='});
  });
  assert.ok(first.ok);assert.equal(second.ok,false);assert.equal(store.data.paymentBatches.length,1);assert.deepEqual(store.data.payments,cash);
  act(()=>provider.unmount());

  console.log(
    "Sibling allocation form, whole-batch confirmation, cash preparation, reviewer controls and cash no-double-counting UI tests passed.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
