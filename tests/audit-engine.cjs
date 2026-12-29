const ts = require("typescript"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename,
  );

const { audit, parseCsv, naira } = require("../src/lib/audit/engine.ts");

const dir = path.join(__dirname, "..", "docs", "audit-demo");
const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
const num = (value) => Number(String(value).replace(/[^0-9.-]/g, ""));

const bank = parseCsv(read("bank-week.csv")).map((row, index) => ({
  row: index + 2, date: row.date, reference: row.reference, description: row.description, amount: num(row.amount),
}));
const reported = parseCsv(read("accountant-weekly.csv")).map((row, index) => ({
  row: index + 2, date: row.date, description: row.description, amount: num(row.amount),
  direction: row.direction.toUpperCase() === "IN" ? "IN" : "OUT",
}));
const payroll = parseCsv(read("payroll.csv")).map((row, index) => ({
  row: index + 2, staffNumber: row.staff_number, name: row.name, gross: num(row.gross),
  deductions: num(row.deductions), net: num(row.net), account: row.account,
}));
const staff = parseCsv(read("staff-list.csv")).map((row) => ({
  staffNumber: row.staff_number, name: row.name, status: row.status, endedOn: row.ended_on || null,
}));

const result = audit({ periodStart: "2027-01-12", periodEnd: "2027-01-16", bank, reported, payroll, staff });
const find = (code) => result.findings.find((finding) => finding.code === code);
const all = (code) => result.findings.filter((finding) => finding.code === code);

/* ---------------------------------------------------------------- */
/* The demo describes a school that leaks money in every way it can  */
/* ---------------------------------------------------------------- */

assert.equal(result.findings.length, 9, "the demo week contains nine separate things to explain");
assert.equal(result.summary.exposure, 1345000, "₦1,345,000 is unaccounted for in one week");
assert.equal(result.summary.bySeverity.CRITICAL, 4);
assert.equal(result.summary.bySeverity.HIGH, 4);
assert.equal(result.summary.bySeverity.WATCH, 1);

/* ---------------------------------------------------------------- */
/* Money in                                                          */
/* ---------------------------------------------------------------- */

const unrecorded = all("UNRECORDED_CREDIT");
assert.equal(unrecorded.length, 2, "two credits arrived that the book never recorded");
assert.equal(unrecorded[0].amount, 450000, "the largest is the cash deposit");
assert.equal(unrecorded[0].severity, "CRITICAL", "cash with no payer named is the worst case");
assert.match(unrecorded[0].detail, /cannot be traced to a pupil/);
assert.equal(unrecorded[1].amount, 15000);
assert.equal(unrecorded[1].severity, "HIGH", "an untraced transfer is serious but not cash");
assert.equal(find("MISSING_FROM_BANK").amount, 60000);
assert.match(find("MISSING_FROM_BANK").detail, /receipt 04412/, "name the receipt so it can be pulled");

/* ---------------------------------------------------------------- */
/* Money out                                                         */
/* ---------------------------------------------------------------- */

const unexplained = find("UNEXPLAINED_DEBIT");
assert.equal(unexplained.amount, 200000);
assert.match(unexplained.detail, /CASH WITHDRAWAL/);

// The ₦120,000 to a personal account is the same money as the ghost salary, so
// it must appear once, attached to the payroll finding — not twice.
assert.equal(
  result.findings.filter((finding) => finding.amount === 120000 && /personal account/i.test(finding.detail)).length,
  1,
  "the transfer and the ghost salary are one debt with two pieces of evidence",
);
assert.equal(result.summary.doubleCounted, 0, "nothing was counted twice in this week");

/* ---------------------------------------------------------------- */
/* Payroll                                                           */
/* ---------------------------------------------------------------- */

const ghost = find("PAYROLL_GHOST");
assert.equal(ghost.amount, 120000);
assert.match(ghost.title, /paid to nobody/);
assert.equal(ghost.evidence.length, 2, "the ghost carries the payroll line and the bank transfer");
assert.match(ghost.evidence[1].text, /−₦120,000/);

const leaver = find("PAYROLL_LEAVER");
assert.equal(leaver.amount, 175000);
assert.match(leaver.detail, /ENDED since 2026-03-31/, "say when they left");

assert.equal(find("PAYROLL_DUPLICATE").amount, 150000);
assert.match(find("PAYROLL_DUPLICATE").detail, /Emeka Obi/);

const shared = find("PAYROLL_SHARED_ACCOUNT");
assert.equal(shared.amount, 160000);
assert.match(shared.detail, /Bisi Adeyemi and Emeka Obi/, "name both holders, without repeating a name");
assert.doesNotMatch(shared.detail, /Emeka Obi \/ Emeka Obi/, "the duplicate line must not pollute the account holder list");

assert.equal(find("PAYROLL_ARITHMETIC").amount, 15000, "the gap is the missing ₦15,000, not the whole salary");
assert.match(find("PAYROLL_ARITHMETIC").detail, /should be ₦160,000/);

/* ---------------------------------------------------------------- */
/* Clean things are not accused                                      */
/* ---------------------------------------------------------------- */

assert.equal(result.findings.filter((finding) => /Tunde Ajayi|Adaeze Nwosu/.test(finding.detail)).length, 0, "staff who are on the list and active are left alone");
assert.equal(all("EXPENSE_NOT_PAID").length, 0, "every reported expense in this week was actually paid");

/* ---------------------------------------------------------------- */
/* The anchors                                                       */
/* ---------------------------------------------------------------- */

assert.equal(result.summary.bankCredits, 812500);
assert.equal(result.summary.reportedIncome, 407500, "the book claims ₦407,500 of the ₦812,500 the bank received");
assert.equal(result.summary.bankDebits, 1785000);
assert.equal(result.summary.reportedExpenses, 1465000);
assert.equal(result.summary.payrollTotal, 1240000);
assert.equal(result.summary.payrollOnBankDebit, 1240000, "the salary batch left the bank in one debit, as reported");

/* ---------------------------------------------------------------- */
/* Edge cases that must not raise false alarms                       */
/* ---------------------------------------------------------------- */

const empty = audit({ periodStart: "2027-01-12", periodEnd: "2027-01-16", bank: [], reported: [], payroll: [], staff: [] });
assert.equal(empty.findings.length, 0, "an empty week reports nothing rather than dividing by zero");
assert.equal(empty.summary.exposure, 0);

const perfect = audit({
  periodStart: "2027-01-12",
  periodEnd: "2027-01-16",
  bank: [{ row: 2, date: "2027-01-12", reference: "R1", description: "TRF FEES", amount: 85000 }],
  reported: [{ row: 2, date: "2027-01-12", description: "Fees", amount: 85000, direction: "IN" }],
  payroll: [{ row: 2, staffNumber: "S1", name: "Ada", gross: 100000, deductions: 10000, net: 90000, account: "001" }],
  staff: [{ staffNumber: "S1", name: "Ada", status: "ACTIVE", endedOn: null }],
});
assert.equal(perfect.findings.length, 0, "a clean week produces a clean report");
assert.equal(perfect.summary.exposure, 0);

/* ---------------------------------------------------------------- */
/* CSV parsing                                                       */
/* ---------------------------------------------------------------- */

const quoted = parseCsv('a,b\r\n"1,000","Fees, termly"\r\n\r\n');
assert.equal(quoted.length, 1);
assert.equal(quoted[0].a, "1,000", "commas inside quotes survive");
assert.equal(quoted[0].b, "Fees, termly");
assert.equal(parseCsv("a,b\n").length, 0, "a header alone yields no rows");

assert.equal(naira(-1234567), "₦1,234,567", "money is always shown unsigned and grouped");
assert.equal(naira(0), "₦0");

console.log("audit engine: all assertions passed");
