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
    applyConsent,
    consentRoster,
    familyConsentSlips,
    latestConsentResponse,
    consentToday,
  } = require("../src/app/portal/demo/consent.ts"),
  { initialiseFamilyData } = require("../src/app/portal/demo/family.ts");
const now = "2026-11-28T12:00:00Z",
  data = buildDemoData(),
  staff = data.staff.find((s) => s.status === "ACTIVE"),
  guardian = data.guardians.find(
    (g) =>
      data.students.filter(
        (s) => s.guardianId === g.id && s.status === "ACTIVE",
      ).length >= 2,
  ),
  children = data.students
    .filter((s) => s.guardianId === guardian.id && s.status === "ACTIVE")
    .slice(0, 2),
  otherGuardian = data.guardians.find((g) => g.id !== guardian.id);
const draft = {
  type: "SAVE_CONSENT_DRAFT",
  id: "trip-slip",
  kind: "CONSENT",
  title: "Fictional school activity",
  body: "Please decide whether this child may take part in our fictional school activity. Read the full arrangement before responding.",
  deadline: "2026-11-29",
  audience: "STUDENTS",
  studentIds: children.map((s) => s.id),
  staffId: staff.id,
};
const before = JSON.stringify(data),
  saved = applyConsent(data, draft, now);
assert.equal(JSON.stringify(data), before);
assert.equal(saved.consentSlips[0].status, "DRAFT");
assert.equal(familyConsentSlips(saved, guardian.id).length, 0);
assert.throws(
  () => applyConsent(data, { ...draft, staffId: "not-staff" }, now),
  /active school staff/,
);
assert.throws(
  () => applyConsent(data, { ...draft, deadline: "2026-02-30" }, now),
  /valid WAT/,
);
assert.throws(
  () =>
    applyConsent(
      data,
      { ...draft, studentIds: [children[0].id, children[0].id] },
      now,
    ),
  /distinct active/,
);
assert.throws(
  () =>
    applyConsent(
      data,
      { ...draft, audience: "CLASS", className: "Not a class" },
      now,
    ),
  /at least one/,
);
const publish = {
  type: "PUBLISH_CONSENT",
  id: draft.id,
  staffId: staff.id,
  confirmed: true,
};
assert.throws(
  () => applyConsent(saved, { ...publish, confirmed: false }, now),
  /checked wording/,
);
const published = applyConsent(saved, publish, now);
assert.equal(published.consentSlips[0].recipients.length, 2);
assert.equal(familyConsentSlips(published, guardian.id).length, 1);
assert.equal(
  familyConsentSlips(published, guardian.id, children[0].id)[0].recipients
    .length,
  1,
);
assert.deepEqual(
  familyConsentSlips(published, guardian.id, children[0].id)[0].studentIds,
  [children[0].id],
);
assert.deepEqual(familyConsentSlips(published, ""), []);
assert.deepEqual(familyConsentSlips(published, otherGuardian.id), []);
assert.throws(
  () => applyConsent(published, { ...draft, title: "Changed wording" }, now),
  /cannot be edited/,
);
assert.throws(
  () => applyConsent(published, publish, now),
  /Only a current draft/,
);
const response = {
  type: "RESPOND_CONSENT",
  id: "answer-one",
  slipId: draft.id,
  studentId: children[0].id,
  guardianId: guardian.id,
  choice: "AGREED",
  signerName: guardian.fullName,
  note: "Fictional family response.",
  confirmed: true,
};
assert.throws(
  () =>
    applyConsent(published, { ...response, guardianId: otherGuardian.id }, now),
  /not addressed/,
);
assert.throws(
  () => applyConsent(published, { ...response, confirmed: false }, now),
  /confirm/,
);
assert.throws(
  () => applyConsent(published, { ...response, choice: "ACKNOWLEDGED" }, now),
  /appropriate/,
);
const agreed = applyConsent(published, response, now);
assert.equal(
  latestConsentResponse(agreed, draft.id, children[0].id).choice,
  "AGREED",
);
assert.equal(
  consentRoster(agreed, agreed.consentSlips[0]).filter((r) => !r.response)
    .length,
  1,
);
assert.throws(
  () => applyConsent(agreed, { ...response, id: "duplicate-choice" }, now),
  /already recorded/,
);
const reminder = {
  type: "RECORD_CONSENT_REMINDER",
  id: "reminder",
  slipId: draft.id,
  staffId: staff.id,
  note: "Please review this fictional slip before the deadline.",
};
const reminded = applyConsent(agreed, reminder, now);
assert.deepEqual(reminded.consentReminders[0].studentIds, [children[1].id]);
assert.throws(
  () => applyConsent(reminded, { ...reminder, id: "again" }, now),
  /already been recorded/,
);
const declined = applyConsent(
  agreed,
  { ...response, id: "changed-answer", choice: "DECLINED" },
  now,
);
assert.equal(declined.consentResponses.length, 2);
assert.equal(
  latestConsentResponse(declined, draft.id, children[0].id).choice,
  "DECLINED",
);
assert.equal(declined.consentSlips, agreed.consentSlips);
assert.throws(
  () => applyConsent(published, response, "2026-11-29T23:00:00Z"),
  /deadline has passed/,
);
assert.equal(consentToday("2026-11-29T22:59:59Z"), "2026-11-29");
assert.equal(consentToday("2026-11-29T23:00:00Z"), "2026-11-30");
const closed = applyConsent(
  agreed,
  {
    type: "CLOSE_CONSENT",
    id: draft.id,
    staffId: staff.id,
    note: "The school activity response period is now closed.",
  },
  now,
);
assert.throws(
  () =>
    applyConsent(
      closed,
      { ...response, id: "closed-new", studentId: children[1].id },
      now,
    ),
  /closed/,
);
const withdrawn = applyConsent(
  closed,
  {
    ...response,
    id: "withdrawal",
    choice: "WITHDRAWN",
    note: "Plans changed; please withdraw this previously given consent.",
  },
  "2026-12-01T12:00:00Z",
);
assert.equal(
  latestConsentResponse(withdrawn, draft.id, children[0].id).choice,
  "WITHDRAWN",
);
assert.equal(withdrawn.consentResponses.length, 2);
assert.throws(
  () => applyConsent(published, { ...response, choice: "WITHDRAWN" }, now),
  /previously agreed/,
);
const moved = {
  ...published,
  students: published.students.map((s) =>
    s.id === children[0].id ? { ...s, guardianId: otherGuardian.id } : s,
  ),
};
assert.throws(() => applyConsent(moved, response, now), /not addressed/);
assert.equal(familyConsentSlips(moved, otherGuardian.id).length, 0);
assert.equal(
  consentRoster(moved, moved.consentSlips[0]).find(
    (r) => r.studentId === children[0].id,
  ).current,
  false,
);
const orphan = {
  ...saved,
  guardians: saved.guardians.filter((g) => g.id !== guardian.id),
};
assert.throws(
  () => applyConsent(orphan, publish, now),
  /existing linked guardian/,
);
let ack = applyConsent(
  data,
  {
    ...draft,
    id: "policy-slip",
    kind: "ACKNOWLEDGEMENT",
    audience: "CLASS",
    className: children[0].className,
    studentIds: [],
  },
  now,
);
ack = applyConsent(ack, { ...publish, id: "policy-slip" }, now);
assert.ok(
  ack.consentSlips[0].recipients.every(
    (r) => r.className === children[0].className,
  ),
);
assert.throws(
  () =>
    applyConsent(
      ack,
      { ...response, slipId: "policy-slip", choice: "AGREED" },
      now,
    ),
  /appropriate/,
);
ack = applyConsent(
  ack,
  { ...response, slipId: "policy-slip", choice: "ACKNOWLEDGED" },
  now,
);
assert.equal(ack.consentResponses[0].choice, "ACKNOWLEDGED");
assert.throws(
  () =>
    applyConsent(
      ack,
      {
        ...response,
        id: "withdraw-ack",
        slipId: "policy-slip",
        choice: "WITHDRAWN",
      },
      now,
    ),
  /previously agreed/,
);
const all = applyConsent(
  applyConsent(
    data,
    { ...draft, id: "all", audience: "ALL", studentIds: [] },
    now,
  ),
  { ...publish, id: "all" },
  now,
);
assert.equal(
  all.consentSlips[0].recipients.length,
  data.students.filter((s) => s.status === "ACTIVE").length,
);
const legacy = { ...data };
delete legacy.consentSlips;
delete legacy.consentResponses;
delete legacy.consentReminders;
const upgraded = initialiseFamilyData(legacy);
assert.deepEqual(upgraded.consentSlips, []);
assert.deepEqual(upgraded.consentResponses, []);
assert.deepEqual(upgraded.consentReminders, []);
assert.equal(initialiseFamilyData(upgraded), upgraded);
console.log(
  "Consent drafts/publication, immutable wording, class/named/all targeting, family isolation, WAT deadlines, non-implied consent, reminders, response history/withdrawal, acknowledgement distinction and migration tests passed.",
);
