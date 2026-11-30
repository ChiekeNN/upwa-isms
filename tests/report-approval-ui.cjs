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
    applyReportApproval,
    reportTeachers,
    reportReviewers,
    reportPublishers,
  } = require("../src/app/portal/demo/report-approval.ts"),
  { isEarlyYears } = require("../src/app/portal/demo/family.ts"),
  {
    ReportApprovalPanel,
  } = require("../src/app/portal/demo/workspaces/report-approval.tsx"),
  { FamilyWorkspace } = require("../src/app/portal/demo/workspaces/family.tsx");
global.document = {
  addEventListener() {},
  removeEventListener() {},
  body: { style: { overflow: "" } },
};
let data = { ...buildDemoData(), familyReports: [], reportSubmissions: [] },
  renderer,
  mode = "school",
  outcome;
const student = data.students.find(
    (s) => s.status === "ACTIVE" && !isEarlyYears(s),
  ),
  teacher = reportTeachers(data)[0],
  reviewer = reportReviewers(data)[0],
  publisher = reportPublishers(data)[0];
function render() {
  const n = React.createElement(
    DemoContext.Provider,
    {
      value: {
        data,
        notify() {},
        commitReport(a) {
          try {
            data = applyReportApproval(data, a);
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
      ? React.createElement(ReportApprovalPanel, { studentId: student.id })
      : React.createElement(FamilyWorkspace),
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
function familyResults() {
  mode = "family";
  act(render);
  const select = renderer.root
    .findAllByType("select")
    .find((s) =>
      s
        .findAllByType("option")
        .some((o) => o.props.value === student.guardianId),
    );
  act(() => select.props.onChange({ target: { value: student.guardianId } }));
  click("Results & attendance");
}
act(render);
change("Report submitting teacher", teacher.id);
change(
  "Report teacher comment",
  "Initial report comment: please continue daily reading practice and class participation.",
);
click("Submit new report version for review");
assert.ok(outcome.ok);
assert.equal(data.familyReports.length, 0);
const first = data.reportSubmissions[0];
change("Report academic reviewer", reviewer.id);
change(
  `Report review note ${first.id}`,
  "Please make the reading feedback more specific before approval.",
);
click("Return for corrections");
assert.ok(outcome.ok);
assert.equal(data.reportSubmissions[0].status, "CHANGES_REQUESTED");
change(
  "Report teacher comment",
  "Revised report comment: reads short passages confidently and should practise longer sentences at home.",
);
click("Submit new report version for review");
assert.ok(outcome.ok);
const second = data.reportSubmissions[0];
change(
  `Report review note ${second.id}`,
  "Reviewed all marks and the revised teacher comment.",
);
click("Approve report version");
assert.ok(outcome.ok);
assert.equal(data.familyReports.length, 0);
familyResults();
assert.ok(text(renderer.toJSON()).includes("No report has been published"));
assert.ok(!button("View published report"));
mode = "school";
act(render);
change("Report school publisher", publisher.id);
change(`Report publish confirmed ${second.id}`, true, true);
click("Publish approved report to family");
assert.ok(outcome.ok);
assert.equal(data.familyReports.length, 1);
assert.equal(data.familyReports[0].workflowId, second.id);
familyResults();
assert.ok(
  text(renderer.toJSON()).includes(`Reviewed version ${second.version}`),
);
click("View published report");
assert.ok(
  text(renderer.toJSON()).includes(
    "Revised report comment: reads short passages confidently",
  ),
);
assert.ok(text(renderer.toJSON()).includes("Approved by"));
act(() => renderer.unmount());
// Real provider must see the first same-event publication and reject the second.
global.window = {
  localStorage: {
    getItem() {
      return null;
    },
    setItem() {},
  },
};
let store, provider;
function Probe() {
  store = useDemo();
  return null;
}
act(() => {
  provider = R.create(
    React.createElement(DemoProvider, null, React.createElement(Probe)),
  );
});
let one, two;
act(() => {
  store.replaceAll("reportSubmissions", [
    { ...second, status: "APPROVED", reviewedByStaffId: reviewer.id },
  ]);
  store.replaceAll("familyReports", []);
  const action = {
    type: "PUBLISH_REPORT",
    id: second.id,
    staffId: publisher.id,
    confirmed: true,
  };
  one = store.commitReport(action);
  two = store.commitReport(action);
});
assert.ok(one.ok);
assert.equal(two.ok, false);
assert.equal(store.data.familyReports.length, 1);
act(() => provider.unmount());
console.log(
  "Teacher submission → correction return → resubmission → academic approval → hidden-until-publication family report UI and atomic duplicate-publication tests passed.",
);
