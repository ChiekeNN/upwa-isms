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
  {
    applyPickup,
    pickupChildren,
    pickupToday,
  } = require("../src/app/portal/demo/pickup.ts"),
  {
    FamilyPickupPanel,
    PickupGateWorkspace,
  } = require("../src/app/portal/demo/workspaces/pickup.tsx");
global.FormData = class {
  constructor(form) {
    this.fields = form.fields;
  }
  get(key) {
    return this.fields[key] ?? null;
  }
};
global.FileReader = class {
  readAsDataURL() {
    this.result = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";
    queueMicrotask(() => this.onload());
  }
};
let data = buildDemoData(),
  mode = "family",
  renderer,
  outcome;
const child = pickupChildren(data)[0],
  staff = data.staff.find((s) => s.status === "ACTIVE"),
  guardianId = child.guardianId,
  today = pickupToday();
function render() {
  const n = React.createElement(
    DemoContext.Provider,
    {
      value: {
        data,
        notify() {},
        commitPickup(action) {
          try {
            const r = applyPickup(data, action);
            data = r.data;
            outcome = { ok: true, blocked: r.blocked };
            render();
            return { ok: true, blocked: r.blocked, message: r.message };
          } catch (e) {
            outcome = { ok: false, error: e.message };
            return outcome;
          }
        },
      },
    },
    mode === "family"
      ? React.createElement(FamilyPickupPanel, { guardianId })
      : React.createElement(PickupGateWorkspace),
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
(async () => {
  act(render);
  await act(async () => {
    await renderer.root.findByType("form").props.onSubmit({
      preventDefault() {},
      currentTarget: {
        reset() {},
        fields: {
          studentId: child.id,
          collectorName: "Fictional Aunt Ada",
          relationship: "Aunt",
          phone: "08012345678",
          validFrom: today,
          validTo: today,
          reason: "Fictional aunt is collecting after class.",
          photo: new File(
            [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0])],
            "fictional.png",
            { type: "image/png" },
          ),
        },
      },
    });
  });
  assert.ok(outcome.ok);
  assert.equal(data.pickupAuthorisations.length, 1);
  assert.equal(data.pickupAuthorisations[0].status, "PENDING_REVIEW");
  const auth = data.pickupAuthorisations[0];
  mode = "school";
  act(render);
  change("Pickup acting staff", staff.id);
  change(
    `School pickup note ${auth.id}`,
    "Confirmed using the existing school guardian contact.",
  );
  assert.equal(button("Approve pickup request").props.disabled, true);
  change(`Guardian contact checked ${auth.id}`, true, true);
  click("Approve pickup request");
  assert.ok(outcome.ok);
  assert.equal(data.pickupAuthorisations[0].status, "APPROVED");
  click("Gate verification");
  change("Gate pupil", child.id);
  change("Gate approved collector", auth.id);
  change("Gate presented name", auth.collectorName);
  click("Check & record demonstration handover");
  assert.ok(outcome.blocked);
  assert.equal(data.pickupHandovers[0].outcome, "BLOCKED");
  assert.ok(text(renderer.toJSON()).includes("blocked collection attempt"));
  change("Gate photo checked", true, true);
  change("Gate identity checked", true, true);
  click("Check & record demonstration handover");
  assert.ok(!outcome.blocked);
  assert.equal(
    data.pickupHandovers.filter((h) => h.outcome === "RELEASED").length,
    1,
  );
  change("Gate presented name", auth.collectorName);
  change("Gate photo checked", true, true);
  change("Gate identity checked", true, true);
  click("Check & record demonstration handover");
  assert.ok(outcome.blocked);
  assert.equal(
    data.pickupHandovers.filter((h) => h.outcome === "RELEASED").length,
    1,
  );
  mode = "family";
  act(render);
  change(
    `Family revocation note ${auth.id}`,
    "Plans changed; remove the permission immediately.",
  );
  click("Withdraw / revoke permission");
  assert.equal(data.pickupAuthorisations[0].status, "REVOKED");
  assert.ok(text(renderer.toJSON()).includes("REVOKED"));
  assert.ok(
    text(renderer.toJSON()).includes("Demonstration handover recorded"),
  );
  act(() => renderer.unmount());
  // Real provider atomicity: approval and two gate actions in one React event
  // must see current state and never record a second release.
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
    store.replaceAll("pickupAuthorisations", [
      {
        ...auth,
        status: "APPROVED",
        guardianContactChecked: true,
        reviewedByStaffId: staff.id,
      },
    ]);
    store.replaceAll("pickupHandovers", []);
    const gate = {
      type: "RECORD_HANDOVER",
      id: "atomic-first",
      studentId: child.id,
      authorisationId: auth.id,
      presentedName: auth.collectorName,
      staffId: staff.id,
      photoChecked: true,
      identityChecked: true,
      note: "",
    };
    first = store.commitPickup(gate);
    second = store.commitPickup({ ...gate, id: "atomic-second" });
  });
  assert.ok(first.ok && !first.blocked);
  assert.ok(second.ok && second.blocked);
  assert.equal(
    store.data.pickupHandovers.filter((h) => h.outcome === "RELEASED").length,
    1,
  );
  act(() => provider.unmount());
  console.log(
    "Family photo request → school approval → blocked checks → handover → duplicate block → family revocation UI, plus real-provider atomic release tests passed.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
