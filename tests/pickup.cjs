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
    applyPickup,
    pickupChildren,
    pickupToday,
    pickupStatus,
    availablePickupPeople,
  } = require("../src/app/portal/demo/pickup.ts"),
  { initialiseFamilyData } = require("../src/app/portal/demo/family.ts");
const now = "2026-11-28T12:00:00Z",
  data = buildDemoData(),
  child = pickupChildren(data)[0],
  guardianId = child.guardianId,
  staff = data.staff.find((s) => s.status === "ACTIVE"),
  otherGuardian = data.guardians.find((g) => g.id !== guardianId);
const request = {
  type: "REQUEST_PICKUP",
  id: "pickup-test",
  studentId: child.id,
  guardianId,
  collectorName: "Sample Ada Collector",
  relationship: "Aunt",
  phone: "08012345678",
  photoName: "fictional.png",
  photoDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
  validFrom: "2026-11-28",
  validTo: "2026-11-30",
  reason: "Fictional aunt will collect after school.",
};
const review = {
  type: "REVIEW_PICKUP",
  id: request.id,
  decision: "APPROVE",
  staffId: staff.id,
  note: "Verified with the existing school guardian contact.",
  guardianContactChecked: true,
};
const gate = {
  type: "RECORD_HANDOVER",
  id: "gate-one",
  studentId: child.id,
  authorisationId: request.id,
  presentedName: request.collectorName,
  staffId: staff.id,
  photoChecked: true,
  identityChecked: true,
  note: "Fictional identity procedure completed.",
};
assert.deepEqual(pickupChildren(data, ""), []);
assert.equal(
  applyPickup(
    data,
    { ...request, photoDataUrl: "/demo-portraits/adult-woman.jpg" },
    now,
  ).data.pickupAuthorisations.length,
  1,
);
assert.throws(
  () =>
    applyPickup(
      data,
      { ...request, photoDataUrl: "https://external.example/photo.jpg" },
      now,
    ),
  /photograph/,
);
const before = JSON.stringify(data),
  pending = applyPickup(data, request, now).data;
assert.equal(JSON.stringify(data), before);
assert.equal(pending.pickupAuthorisations[0].status, "PENDING_REVIEW");
assert.equal(availablePickupPeople(pending, child.id, "2026-11-28").length, 0);
assert.equal(applyPickup(pending, gate, now).blocked, true);
assert.equal(pending.pickupHandovers.length, 0);
assert.throws(
  () => applyPickup(data, { ...request, guardianId: otherGuardian.id }, now),
  /linked/,
);
const secondary = data.students.find(
  (s) => s.className.startsWith("JSS") || s.className.startsWith("SS"),
);
assert.ok(secondary);
assert.throws(
  () =>
    applyPickup(
      data,
      { ...request, guardianId: secondary.guardianId, studentId: secondary.id },
      now,
    ),
  /Primary/,
);
assert.throws(
  () => applyPickup(data, { ...request, validFrom: "2026-02-30" }, now),
  /Choose today/,
);
assert.throws(
  () => applyPickup(data, { ...request, validTo: "2027-01-01" }, now),
  /30 days/,
);
assert.throws(
  () =>
    applyPickup(
      data,
      { ...request, photoDataUrl: "data:application/pdf;base64,JVBERi0=" },
      now,
    ),
  /photograph/,
);
assert.throws(
  () => applyPickup(pending, { ...request, id: "overlap" }, now),
  /overlapping/,
);
assert.throws(
  () => applyPickup(pending, { ...review, guardianContactChecked: false }, now),
  /Approval requires/,
);
assert.throws(
  () => applyPickup(pending, { ...review, staffId: "non-staff" }, now),
  /active school staff/,
);
const rejected = applyPickup(
  pending,
  { ...review, decision: "REJECT" },
  now,
).data;
assert.equal(availablePickupPeople(rejected, child.id, "2026-11-28").length, 0);
assert.throws(() => applyPickup(rejected, review, now), /already/);
const approved = applyPickup(pending, review, now).data;
assert.equal(availablePickupPeople(approved, child.id, "2026-11-28").length, 1);
assert.equal(
  pickupStatus(approved.pickupAuthorisations[0], "2026-12-01"),
  "EXPIRED",
);
assert.equal(
  pickupStatus(approved.pickupAuthorisations[0], "2026-11-27"),
  "NOT_YET_VALID",
);
assert.equal(
  applyPickup(approved, { ...gate, presentedName: "Different person" }, now)
    .blocked,
  true,
);
assert.equal(
  applyPickup(approved, { ...gate, photoChecked: false }, now).blocked,
  true,
);
assert.equal(
  applyPickup(approved, { ...gate, identityChecked: false }, now).blocked,
  true,
);
assert.equal(applyPickup(approved, gate, "2026-12-01T12:00:00Z").blocked, true);
const released = applyPickup(
  approved,
  { ...gate, presentedName: "  SAMPLE   ADA COLLECTOR " },
  now,
);
assert.equal(released.blocked, false);
assert.equal(released.data.pickupHandovers[0].outcome, "RELEASED");
assert.equal(
  released.data.pickupHandovers[0].staffName,
  `${staff.firstName} ${staff.lastName}`,
);
assert.equal(
  released.data.pickupHandovers[0].studentName.includes(child.firstName),
  true,
);
const twice = applyPickup(released.data, { ...gate, id: "gate-two" }, now);
assert.equal(twice.blocked, true);
assert.equal(
  twice.data.pickupHandovers.filter((h) => h.outcome === "RELEASED").length,
  1,
);
assert.equal(twice.data.pickupHandovers.length, 2);
assert.throws(() => applyPickup(released.data, gate, now), /already/);
assert.equal(
  applyPickup(
    released.data,
    { ...gate, id: "next-day" },
    "2026-11-29T12:00:00Z",
  ).blocked,
  false,
);
const otherChild = pickupChildren(data).find((s) => s.id !== child.id);
assert.ok(otherChild);
assert.equal(
  applyPickup(
    approved,
    { ...gate, id: "wrong-child", studentId: otherChild.id },
    now,
  ).blocked,
  true,
);
const revoke = {
  type: "REVOKE_PICKUP",
  id: request.id,
  guardianId,
  note: "Change of arrangement; revoke this permission immediately.",
};
assert.throws(
  () => applyPickup(approved, { ...revoke, guardianId: otherGuardian.id }, now),
  /household/,
);
const revoked = applyPickup(released.data, revoke, now).data;
assert.equal(revoked.pickupHandovers, released.data.pickupHandovers);
assert.equal(revoked.pickupAuthorisations[0].history.length, 3);
assert.equal(availablePickupPeople(revoked, child.id, "2026-11-28").length, 0);
assert.equal(
  applyPickup(revoked, { ...gate, id: "gate-after-revoke" }, now).blocked,
  true,
);
const moved = {
  ...approved,
  students: approved.students.map((s) =>
    s.id === child.id ? { ...s, guardianId: otherGuardian.id } : s,
  ),
};
assert.equal(availablePickupPeople(moved, child.id, "2026-11-28").length, 0);
const orphanGuardian = {
  ...approved,
  guardians: approved.guardians.filter((g) => g.id !== guardianId),
};
assert.equal(
  availablePickupPeople(orphanGuardian, child.id, "2026-11-28").length,
  0,
);
assert.throws(
  () =>
    applyPickup(
      { ...pending, guardians: orphanGuardian.guardians },
      review,
      now,
    ),
  /Approval requires/,
);
const withdrawn = {
  ...approved,
  students: approved.students.map((s) =>
    s.id === child.id ? { ...s, status: "WITHDRAWN" } : s,
  ),
};
assert.throws(() => applyPickup(withdrawn, gate, now), /active Primary/);
assert.equal(pickupToday("2026-11-28T22:59:59Z"), "2026-11-28");
assert.equal(pickupToday("2026-11-28T23:00:00Z"), "2026-11-29");
const legacy = { ...data };
delete legacy.pickupAuthorisations;
delete legacy.pickupHandovers;
const upgraded = initialiseFamilyData(legacy);
assert.deepEqual(upgraded.pickupAuthorisations, []);
assert.deepEqual(upgraded.pickupHandovers, []);
assert.equal(initialiseFamilyData(upgraded), upgraded);
console.log(
  "Pickup scope, date/WAT boundaries, school approval, photo/check requirements, rejection/revocation, duplicate release, immutable histories and migration tests passed.",
);
