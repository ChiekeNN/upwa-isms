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
  R = require("react-test-renderer"),
  { act } = R,
  {
    DemoContext,
    DemoProvider,
    useDemo,
  } = require("../src/app/portal/demo/store.tsx"),
  { buildDemoData } = require("../src/app/portal/demo/seed.ts"),
  { applyConsent, consentToday } = require("../src/app/portal/demo/consent.ts"),
  {
    FamilyConsentPanel,
    ConsentSchoolWorkspace,
  } = require("../src/app/portal/demo/workspaces/consent.tsx");
let data = buildDemoData(),
  mode = "school",
  renderer,
  outcome;
const staff = data.staff.find((s) => s.status === "ACTIVE"),
  guardian = data.guardians.find(
    (g) =>
      data.students.filter(
        (s) => s.guardianId === g.id && s.status === "ACTIVE",
      ).length >= 2,
  ),
  children = data.students
    .filter((s) => s.guardianId === guardian.id && s.status === "ACTIVE")
    .slice(0, 2),
  today = consentToday();
function render() {
  const n = React.createElement(
    DemoContext.Provider,
    {
      value: {
        data,
        notify() {},
        commitConsent(a) {
          try {
            data = applyConsent(data, a);
            outcome = { ok: true };
            render();
            return outcome;
          } catch (e) {
            outcome = { ok: false, error: e.message };
            return outcome;
          }
        },
      },
    },
    mode === "school"
      ? React.createElement(ConsentSchoolWorkspace)
      : React.createElement(FamilyConsentPanel, { guardianId: guardian.id }),
  );
  if (renderer) renderer.update(n);
  else renderer = R.create(n);
}
const text = (n) =>
  typeof n === "string" ? n : (n?.children ?? []).map(text).join("");
const button = (label) =>
  renderer.root.findAllByType("button").find((b) => text(b) === label);
function click(label) {
  const b = button(label);
  assert.ok(b, label);
  act(() => b.props.onClick());
}
function change(label, value, checked = false) {
  act(() =>
    renderer.root
      .findByProps({ "aria-label": label })
      .props.onChange({ target: checked ? { checked: value } : { value } }),
  );
}
act(render);
change("Consent acting staff", staff.id);
change("Consent draft title", "Fictional activity permission");
change(
  "Consent draft body",
  "Please decide whether each child can join this fictional activity; this is a demonstration, not a real permission slip.",
);
change("Consent draft deadline", today);
change("Consent draft audience", "STUDENTS");
for (const child of children) change(`Consent target ${child.id}`, true, true);
act(() =>
  renderer.root.findByType("form").props.onSubmit({ preventDefault() {} }),
);
assert.ok(outcome.ok);
assert.equal(data.consentSlips[0].status, "DRAFT");
const slip = data.consentSlips[0];
assert.equal(button("Publish slip to families").props.disabled, true);
change(`Consent publish checked ${slip.id}`, true, true);
click("Publish slip to families");
assert.ok(outcome.ok);
assert.equal(data.consentSlips[0].recipients.length, 2);
mode = "family";
act(render);
const firstKey = `${slip.id}:${children[0].id}`,
  secondKey = `${slip.id}:${children[1].id}`;
assert.equal(
  renderer.root.findByProps({ "aria-label": `Consent choice ${firstKey}` })
    .props.value,
  "",
);
const responseButtons = () =>
  renderer.root
    .findAllByType("button")
    .filter((b) => text(b) === "Record response for this child");
assert.ok(responseButtons().every((b) => b.props.disabled));
change(`Consent confirmed ${firstKey}`, true, true);
assert.ok(responseButtons()[0].props.disabled);
change(`Consent choice ${firstKey}`, "AGREED");
act(() => responseButtons()[0].props.onClick());
assert.ok(outcome.ok);
assert.equal(data.consentResponses.length, 1);
assert.equal(data.consentResponses[0].studentId, children[0].id);
assert.equal(data.consentResponses[0].choice, "AGREED");
assert.ok(text(renderer.toJSON()).includes("Consent given"));
assert.equal(
  renderer.root.findByProps({ "aria-label": `Consent choice ${secondKey}` })
    .props.value,
  "",
);
mode = "school";
act(render);
change("Consent acting staff", staff.id);
change(
  `Consent school note ${slip.id}`,
  "Please read the activity wording and respond by the deadline.",
);
click("Record local reminder — not sent");
assert.ok(outcome.ok);
assert.deepEqual(data.consentReminders[0].studentIds, [children[1].id]);
change(`Consent register filter ${slip.id}`, "PENDING");
assert.ok(text(renderer.toJSON()).includes("awaiting first response"));
click("Close slip");
assert.ok(outcome.ok);
assert.equal(data.consentSlips[0].status, "CLOSED");
mode = "family";
act(render);
assert.ok(text(renderer.toJSON()).includes("This slip is closed"));
assert.equal(responseButtons().length, 0);
change(
  `Consent note ${firstKey}`,
  "Plans changed; withdraw this fictional permission.",
);
change(`Consent confirmed ${firstKey}`, true, true);
click("Withdraw previously given consent");
assert.ok(outcome.ok);
assert.equal(data.consentResponses.length, 2);
assert.equal(data.consentResponses[0].choice, "WITHDRAWN");
assert.ok(text(renderer.toJSON()).includes("Consent withdrawn"));
// Acknowledgements expose no agree/decline choices and are labelled read-only.
data = applyConsent(data, {
  type: "SAVE_CONSENT_DRAFT",
  id: "ack-ui",
  kind: "ACKNOWLEDGEMENT",
  title: "Fictional school notice",
  body: "Please read this fictional school notice. A read acknowledgement does not give consent for an activity.",
  deadline: today,
  audience: "STUDENTS",
  studentIds: [children[0].id],
  staffId: staff.id,
});
data = applyConsent(data, {
  type: "PUBLISH_CONSENT",
  id: "ack-ui",
  staffId: staff.id,
  confirmed: true,
});
act(render);
const ackKey = `ack-ui:${children[0].id}`,
  ackSelect = renderer.root.findByProps({
    "aria-label": `Consent choice ${ackKey}`,
  });
assert.equal(ackSelect.props.value, "ACKNOWLEDGED");
assert.ok(
  !ackSelect.findAllByType("option").some((o) => o.props.value === "AGREED"),
);
change(`Consent confirmed ${ackKey}`, true, true);
click("Record response for this child");
assert.ok(outcome.ok);
assert.equal(data.consentResponses[0].choice, "ACKNOWLEDGED");
assert.ok(text(renderer.toJSON()).includes("Read acknowledged — not consent"));
act(() => renderer.unmount());
// The real provider must reject a duplicate same-event response, not create two histories.
global.window = {
  localStorage: {
    getItem() {
      return null;
    },
    setItem() {},
  },
};
let provider, store;
function Probe() {
  store = useDemo();
  return null;
}
act(() => {
  provider = R.create(
    React.createElement(DemoProvider, null, React.createElement(Probe)),
  );
});
let first, second;
act(() => {
  store.replaceAll("consentSlips", [
    { ...data.consentSlips.find((s) => s.id === slip.id), status: "PUBLISHED" },
  ]);
  store.replaceAll("consentResponses", []);
  const response = {
    type: "RESPOND_CONSENT",
    id: "atomic-first",
    slipId: slip.id,
    studentId: children[0].id,
    guardianId: guardian.id,
    choice: "DECLINED",
    signerName: guardian.fullName,
    note: "Fictional response only.",
    confirmed: true,
  };
  first = store.commitConsent(response);
  second = store.commitConsent({ ...response, id: "atomic-second" });
});
assert.ok(first.ok);
assert.equal(second.ok, false);
assert.equal(store.data.consentResponses.length, 1);
act(() => provider.unmount());
console.log(
  "School draft/publish → family explicit consent → targeted local reminder → closure → withdrawal UI and real-provider duplicate-response tests passed.",
);
