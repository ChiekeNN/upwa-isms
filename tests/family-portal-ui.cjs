const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
for (const ext of [".ts", ".tsx"])
  require.extensions[ext] = (module, path) =>
    module._compile(
      ts.transpileModule(fs.readFileSync(path, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
        },
      }).outputText,
      path,
    );
const React = require("react"),
  Renderer = require("react-test-renderer"),
  { act } = Renderer;
const { DemoContext } = require("../src/app/portal/demo/store.tsx");
const {
  FamilyWorkspace,
} = require("../src/app/portal/demo/workspaces/family.tsx");
const {
  FamilyServiceDesk,
} = require("../src/app/portal/demo/workspaces/family-service-desk.tsx");
const { buildDemoData } = require("../src/app/portal/demo/seed.ts");
const { fullName } = require("../src/app/portal/demo/format.ts");
global.document = {
  addEventListener() {},
  removeEventListener() {},
  body: { style: { overflow: "" } },
};
let data = buildDemoData(),
  renderer,
  view = FamilyWorkspace;
let store = {
  data,
  notify() {},
  create(key, value) {
    const r = { ...value, id: "test-" + Date.now() };
    data = { ...data, [key]: [r, ...data[key]] };
    render();
    return r;
  },
  update(key, id, patch) {
    data = {
      ...data,
      [key]: data[key].map((r) => (r.id === id ? { ...r, ...patch } : r)),
    };
    render();
  },
};
function render() {
  store = { ...store, data };
  const element = React.createElement(
    DemoContext.Provider,
    { value: store },
    React.createElement(view),
  );
  if (renderer) renderer.update(element);
  else renderer = Renderer.create(element);
}
const text = (n) =>
  typeof n === "string" ? n : (n?.children ?? []).map(text).join("");
const page = () => text(renderer.toJSON());
const button = (label) =>
  renderer.root
    .findAllByType("button")
    .find((b) => text(b.toJSON ? b.toJSON() : b) === label);
function click(label) {
  const b = button(label);
  assert.ok(b, `Button not found: ${label}`);
  act(() => b.props.onClick());
}
act(render);
assert.ok(page().includes("Super admin"));
for (const label of [
  "Dashboard",
  "My children",
  "Fees & payments",
  "Results & attendance",
  "Notices & calendar",
  "Pickup permissions",
  "Consent & acknowledgements",
  "Requests & messages",
])
  assert.ok(button(label));
const familySelect = renderer.root
  .findAllByType("select")
  .find((s) =>
    s
      .findAllByType("option")
      .some((o) => String(o.props.value).startsWith("grd-")),
  );
const family =
  data.guardians.find(
    (g) => data.students.filter((s) => s.guardianId === g.id).length === 1,
  ) || data.guardians[0];
act(() => familySelect.props.onChange({ target: { value: family.id } }));
const children = data.students.filter((s) => s.guardianId === family.id);
const other = data.students.find(
  (s) =>
    s.guardianId !== family.id &&
    !children.some((c) => fullName(c) === fullName(s)),
);
click("My children");
assert.ok(page().includes(fullName(children[0])));
assert.ok(!page().includes(fullName(other)));
click("Fees & payments");
assert.ok(page().includes("Submit transfer evidence"));
assert.ok(!page().includes("No sign-in"));
click("Results & attendance");
assert.ok(page().includes("Published reports"));
assert.ok(page().includes("Attendance"));
click("Notices & calendar");
assert.ok(page().includes("School notices"));
assert.ok(!page().includes("All teaching staff"));
click("Requests & messages");
const OriginalFormData = global.FormData;
global.FormData = class {
  constructor(form) {
    this.fields = form.fields;
  }
  get(key) {
    return this.fields[key] ?? null;
  }
};
const form = renderer.root.findAllByType("form")[0];
act(() =>
  form.props.onSubmit({
    preventDefault() {},
    currentTarget: {
      fields: {
        student: children[0].id,
        category: "Absence",
        subject: "Sample absence",
        body: "Please excuse this sample absence.",
        absenceDate: "2026-11-28",
      },
      reset() {},
    },
  }),
);
assert.equal(data.familyRequests.length, 1);
assert.equal(data.familyRequests[0].guardianId, family.id);
assert.equal(data.familyRequests[0].studentId, children[0].id);
assert.equal(data.familyRequests[0].status, "OPEN");
const modeSelect = renderer.root
  .findAllByType("select")
  .find((s) => s.props.value === "parent");
act(() => modeSelect.props.onChange({ target: { value: "sponsor" } }));
for (const label of [
  "My children",
  "Results & attendance",
  "Notices & calendar",
  "Pickup permissions",
  "Consent & acknowledgements",
])
  assert.ok(!button(label));
click("Requests & messages");
assert.ok(!page().includes("Sample absence"));
const topic = renderer.root
  .findAllByType("select")
  .find((s) => s.props.name === "category");
assert.equal(topic.findAllByType("option").length, 1);
assert.equal(text(topic.findByType("option")), "Fees");
view = FamilyServiceDesk;
act(render);
assert.ok(page().includes("Sample absence"));
const enquiry = renderer.root
  .findAllByType("button")
  .find((b) => text(b).startsWith("Sample absence"));
act(() => enquiry.props.onClick());
const response = renderer.root.findByType("textarea");
act(() =>
  response.props.onChange({
    target: { value: "School received your explanation." },
  }),
);
const schoolForm = renderer.root.findByType("form");
act(() =>
  schoolForm.props.onSubmit({
    preventDefault() {},
    currentTarget: { fields: { status: "AWAITING_PARENT" } },
  }),
);
assert.equal(data.familyRequests[0].status, "AWAITING_PARENT");
assert.equal(data.familyRequests[0].replies[0].by, "SCHOOL");
view = FamilyWorkspace;
act(render);
const familyAgain = renderer.root
  .findAllByType("select")
  .find((s) =>
    s
      .findAllByType("option")
      .some((o) => String(o.props.value).startsWith("grd-")),
  );
act(() => familyAgain.props.onChange({ target: { value: family.id } }));
click("Requests & messages");
const conversation = renderer.root
  .findAllByType("button")
  .find((b) => text(b).startsWith("Sample absence"));
assert.ok(conversation);
act(() => conversation.props.onClick());
assert.ok(page().includes("School received your explanation."));
global.FormData = OriginalFormData;
act(() => renderer.unmount());
console.log(
  "Family UI tabs, child filtering, sponsor restrictions, request submission and school/family reply round-trip tests passed.",
);

// A family evidence submission must reach bursary pending, and only confirmation
// may produce a receipt. Use a sample PDF and browser FileReader stub.
(async () => {
  renderer = null;
  view = FamilyWorkspace;
  act(render);
  const selector = renderer.root
    .findAllByType("select")
    .find((s) =>
      s
        .findAllByType("option")
        .some((o) => String(o.props.value).startsWith("grd-")),
    );
  act(() => selector.props.onChange({ target: { value: family.id } }));
  click("Fees & payments");
  click("Submit transfer evidence");
  global.FormData = class {
    constructor(form) {
      this.fields = form.fields;
    }
    get(key) {
      return this.fields[key] ?? null;
    }
  };
  global.FileReader = class {
    readAsDataURL(file) {
      this.result = "data:application/pdf;base64,JVBERi0xLjQ=";
      queueMicrotask(() => this.onload());
    }
  };
  const file = new File(["%PDF-1.4\nSample only"], "sample-evidence.pdf", {
    type: "application/pdf",
  });
  const submit = renderer.root.findByType("form");
  await act(async () => {
    await submit.props.onSubmit({
      preventDefault() {},
      currentTarget: {
        fields: {
          amount: "100",
          reference: "FAMILY-UI-TEST-TRANSFER",
          date: new Date().toISOString().slice(0, 10),
          sender: family.fullName,
          bank: "Sample Bank",
          evidence: file,
        },
      },
    });
  });
  const payment = data.payments.find(
    (p) => p.reference === "FAMILY-UI-TEST-TRANSFER",
  );
  assert.ok(payment);
  assert.equal(payment.status, "PENDING_REVIEW");
  assert.equal(payment.submittedByGuardianId, family.id);
  assert.ok(payment.evidenceDataUrl);
  assert.ok(payment.receiptNumber.startsWith("PENDING-"));
  const {
    FinanceWorkspace,
  } = require("../src/app/portal/demo/workspaces/finance.tsx");
  view = FinanceWorkspace;
  act(render);
  const reviewTab = renderer.root
    .findAllByType("button")
    .find((b) => text(b).startsWith("Awaiting review"));
  act(() => reviewTab.props.onClick());
  const row = renderer.root
    .findAllByType("li")
    .find((r) => text(r).includes("FAMILY-UI-TEST-TRANSFER"));
  assert.ok(row);
  assert.ok(
    row
      .findAllByType("a")
      .some((a) => a.props.download === "sample-evidence.pdf"),
  );
  global.window = { confirm: () => true };
  const confirm = row
    .findAllByType("button")
    .find((b) => text(b) === "Confirm");
  act(() => confirm.props.onClick());
  const verified = data.payments.find((p) => p.id === payment.id);
  assert.equal(verified.status, "CONFIRMED");
  assert.ok(verified.receiptNumber.startsWith("UPWA/RCPT/"));
  global.FormData = OriginalFormData;
  act(() => renderer.unmount());
  console.log(
    "Family evidence → pending bursary queue → reviewed confirmation and receipt tests passed.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
