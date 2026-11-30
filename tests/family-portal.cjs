const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (module, path) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    path,
  );
const { buildDemoData } = require("../src/app/portal/demo/seed.ts");
const {
  familyChildren,
  familyInvoices,
  invoiceOutstanding,
  initialiseFamilyData,
  makeFamilyReport,
  parentNoticeVisible,
  familyEventVisible,
  validateFamilyTransfer,
} = require("../src/app/portal/demo/family.ts");
const { invoiceTotal } = require("../src/app/portal/demo/format.ts");
const data = buildDemoData(new Date("2026-11-28T12:00:00Z"));
assert.ok(data.familyReports.length);
assert.deepEqual(data.familyRequests, []);
const g = data.guardians.find((g) => familyChildren(data, g.id).length > 1);
assert.ok(g);
const children = familyChildren(data, g.id),
  ids = new Set(children.map((s) => s.id)),
  invoices = familyInvoices(data, g.id);
assert.ok(invoices.length);
assert.ok(children.every((c) => c.guardianId === g.id));
assert.ok(invoices.every((i) => ids.has(i.studentId)));
assert.deepEqual(familyChildren(data, "unknown"), []);
assert.deepEqual(familyInvoices(data, "unknown"), []);
const other = data.invoices.find((i) => !ids.has(i.studentId));
assert.ok(other);
assert.throws(
  () => validateFamilyTransfer(data, g, other.id, 50, "NEW-REF"),
  /belonging/,
);
const invoice = invoices[0];
for (const amount of [0, -1, Infinity, NaN, 12.345])
  assert.throws(
    () => validateFamilyTransfer(data, g, invoice.id, amount, "NEW-REF"),
    /amount/,
  );
assert.equal(
  validateFamilyTransfer(data, g, invoice.id, 50.25, "NEW-REF").id,
  invoice.id,
);
const p = {
  id: "test",
  studentId: invoice.studentId,
  invoiceId: invoice.id,
  amount: 100,
  status: "PENDING_REVIEW",
  reference: "DUP-REF",
};
assert.equal(invoiceOutstanding(invoice, [p]), invoiceTotal(invoice));
assert.equal(
  invoiceOutstanding(invoice, [{ ...p, status: "CONFIRMED" }]),
  Math.max(0, invoiceTotal(invoice) - 100),
);
assert.equal(
  invoiceOutstanding(invoice, [{ ...p, status: "REJECTED" }]),
  invoiceTotal(invoice),
);
assert.throws(
  () =>
    validateFamilyTransfer(
      { ...data, payments: [p] },
      g,
      invoice.id,
      100,
      " dup-ref ",
    ),
  /already recorded/,
);
const old = { ...data };
delete old.familyRequests;
delete old.familyReports;
const migrated = initialiseFamilyData(old);
assert.ok(migrated.familyReports.length);
assert.equal(migrated.students, data.students);
assert.equal(migrated.payments, data.payments);
assert.equal(initialiseFamilyData(migrated), migrated);
const pupil = data.students.find((s) => s.className.startsWith("Primary"));
const snapshot = makeFamilyReport(data, pupil, "2026-11-28T12:00:00Z"),
  original = JSON.stringify(snapshot);
const score = data.scores.find((s) => s.studentId === pupil.id);
assert.ok(score);
score.exam = 0;
assert.equal(JSON.stringify(snapshot), original); // published snapshots never alias mutable marks
const early = data.students.find((s) => s.className === "Nursery 1");
const earlyReport = makeFamilyReport(data, early);
assert.equal(earlyReport.kind, "DEVELOPMENTAL");
assert.deepEqual(earlyReport.rows, []);
const notice = { status: "SENT", audience: "All parents and guardians" };
assert.equal(parentNoticeVisible(notice, children, 100), true);
assert.equal(
  parentNoticeVisible({ ...notice, status: "DRAFT" }, children, 100),
  false,
);
assert.equal(
  parentNoticeVisible(
    { ...notice, audience: "All teaching staff" },
    children,
    100,
  ),
  false,
);
assert.equal(
  parentNoticeVisible({ ...notice, audience: "Unknown" }, children, 100),
  false,
);
assert.equal(
  parentNoticeVisible(
    { ...notice, audience: "Parents with an outstanding balance" },
    children,
    0,
  ),
  false,
);
assert.equal(parentNoticeVisible(notice, [], 100), false);
assert.equal(familyEventVisible({ audience: "All pupils and parents" }), true);
assert.equal(familyEventVisible({ audience: "All teaching staff" }), false);
console.log(
  "Family scope, transfer validation, confirmed-only balances, migration, snapshots and notice audience tests passed.",
);
