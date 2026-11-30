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
    applyReportApproval,
    reportSource,
    reportSubmissionCurrent,
    reportTeachers,
    reportReviewers,
    reportPublishers,
  } = require("../src/app/portal/demo/report-approval.ts"),
  {
    isEarlyYears,
    initialiseFamilyData,
  } = require("../src/app/portal/demo/family.ts");
const now = "2026-11-28T12:00:00Z",
  data = buildDemoData(),
  student = data.students.find(
    (s) => s.status === "ACTIVE" && !isEarlyYears(s),
  ),
  teacher = reportTeachers(data)[0],
  reviewer = reportReviewers(data)[0],
  publisher = reportPublishers(data)[0];
assert.ok(student && teacher && reviewer && publisher);
assert.ok(reportSource(data, student.id));
const submit = {
    type: "SUBMIT_REPORT",
    id: "report-test",
    studentId: student.id,
    staffId: teacher.id,
    comment:
      "The pupil is progressing steadily and should practise reading and revision at home.",
  },
  review = {
    type: "REVIEW_REPORT",
    id: submit.id,
    staffId: reviewer.id,
    decision: "APPROVE",
    note: "Checked all subject scores and the teacher comment.",
  },
  publish = {
    type: "PUBLISH_REPORT",
    id: submit.id,
    staffId: publisher.id,
    confirmed: true,
  };
const original = JSON.stringify(data),
  submitted = applyReportApproval(data, submit, now);
assert.equal(JSON.stringify(data), original);
assert.equal(submitted.familyReports, data.familyReports);
assert.equal(submitted.reportSubmissions[0].status, "SUBMITTED");
assert.throws(
  () => applyReportApproval(submitted, { ...submit, id: "duplicate" }, now),
  /in-progress/,
);
assert.throws(
  () => applyReportApproval(submitted, publish, now),
  /approved version/,
);
assert.throws(
  () => applyReportApproval(data, { ...submit, staffId: reviewer.id }, now),
  /teacher/,
);
const missing = {
  ...data,
  scores: data.scores.filter(
    (s) =>
      s.id !==
      data.scores.find(
        (s) =>
          s.studentId === student.id &&
          s.session === data.settings.session &&
          s.term === data.settings.currentTerm,
      ).id,
  ),
};
assert.throws(
  () => applyReportApproval(missing, submit, now),
  /Complete every/,
);
const invalid = {
  ...data,
  scores: data.scores.map((s) =>
    s.studentId === student.id ? { ...s, exam: 999 } : s,
  ),
};
assert.throws(
  () => applyReportApproval(invalid, submit, now),
  /invalid component/,
);
const promoted = {
  ...submitted,
  staff: submitted.staff.map((s) =>
    s.id === teacher.id ? { ...s, role: "Head Teacher" } : s,
  ),
};
assert.throws(
  () => applyReportApproval(promoted, { ...review, staffId: teacher.id }, now),
  /different/,
);
const returned = applyReportApproval(
  submitted,
  {
    ...review,
    decision: "RETURN",
    note: "Please add specific feedback on reading progress.",
  },
  now,
);
assert.equal(returned.reportSubmissions[0].status, "CHANGES_REQUESTED");
assert.equal(returned.familyReports, data.familyReports);
const resubmitted = applyReportApproval(
  returned,
  {
    ...submit,
    id: "report-revision",
    comment:
      "Revised comment: reading is improving; continue daily practice at home.",
  },
  now,
);
assert.equal(resubmitted.reportSubmissions.length, 2);
assert.ok(
  resubmitted.reportSubmissions[0].version >
    resubmitted.reportSubmissions[1].version,
);
assert.equal(resubmitted.reportSubmissions[1].snapshot.comment, submit.comment);
const changed = {
  ...submitted,
  scores: submitted.scores.map((s) =>
    s.studentId === student.id
      ? { ...s, exam: s.exam === 0 ? 1 : s.exam - 1 }
      : s,
  ),
};
assert.equal(
  reportSubmissionCurrent(changed, submitted.reportSubmissions[0]),
  false,
);
assert.throws(() => applyReportApproval(changed, review, now), /changed/);
const approved = applyReportApproval(submitted, review, now);
assert.equal(approved.familyReports, data.familyReports);
assert.equal(approved.reportSubmissions[0].status, "APPROVED");
assert.throws(
  () => applyReportApproval(approved, { ...publish, confirmed: false }, now),
  /confirmation/,
);
assert.throws(
  () =>
    applyReportApproval({ ...approved, scores: changed.scores }, publish, now),
  /source changed/,
);
const returnedApproved = applyReportApproval(
  approved,
  { ...review, decision: "RETURN" },
  now,
);
assert.equal(returnedApproved.reportSubmissions[0].status, "CHANGES_REQUESTED");
const published = applyReportApproval(approved, publish, now);
assert.equal(published.familyReports.length, data.familyReports.length + 1);
assert.equal(published.familyReports[0].workflowId, submit.id);
assert.equal(
  published.familyReports[0].approvedBy,
  approved.reportSubmissions[0].reviewedBy,
);
assert.equal(published.familyReports[0].comment, submit.comment);
assert.deepEqual(published.familyReports.slice(1), data.familyReports);
assert.equal(published.reportSubmissions[0].history.length, 3);
assert.throws(
  () => applyReportApproval(published, publish, now),
  /approved version/,
);
const issued = JSON.stringify(published.familyReports[0]);
let next = { ...published, scores: changed.scores };
next = applyReportApproval(
  next,
  { ...submit, id: "corrected-publication" },
  now,
);
next = applyReportApproval(
  next,
  { ...review, id: "corrected-publication" },
  now,
);
next = applyReportApproval(
  next,
  { ...publish, id: "corrected-publication" },
  now,
);
assert.equal(next.familyReports.length, published.familyReports.length + 1);
assert.equal(
  JSON.stringify(next.familyReports.find((r) => r.workflowId === submit.id)),
  issued,
);
assert.ok(next.familyReports[0].version > published.familyReports[0].version);
const early = data.students.find(
  (s) => s.status === "ACTIVE" && isEarlyYears(s),
);
const developmental = applyReportApproval(
  data,
  {
    ...submit,
    id: "early",
    studentId: early.id,
    comment:
      "Developmental assessment: enjoys group play, recognises colours and is building fine motor skills.",
  },
  now,
);
assert.equal(developmental.reportSubmissions[0].snapshot.kind, "DEVELOPMENTAL");
assert.deepEqual(developmental.reportSubmissions[0].snapshot.rows, []);
assert.ok(
  developmental.reportSubmissions[0].snapshot.comment.includes(
    "Developmental assessment",
  ),
);
const legacy = { ...data };
delete legacy.reportSubmissions;
const upgraded = initialiseFamilyData(legacy);
assert.deepEqual(upgraded.reportSubmissions, []);
assert.equal(upgraded.familyReports, data.familyReports);
assert.equal(initialiseFamilyData(upgraded), upgraded);
assert.ok(
  !fs
    .readFileSync("src/app/portal/demo/workspaces/academics.tsx", "utf8")
    .includes("replaceAll('familyReports'"),
);
assert.ok(
  !fs
    .readFileSync("src/app/portal/demo/workspaces/academics.tsx", "utf8")
    .includes("signed electronically"),
);
console.log(
  "Report completeness, teacher/reviewer roles, correction versions, stale approval/publication guards, immutable reviewed family publications, Early Years assessments and migration tests passed.",
);
