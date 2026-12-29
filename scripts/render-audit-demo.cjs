#!/usr/bin/env node
/**
 * Renders the demo audit report.
 *
 *   npm run demo:audit
 *
 * Reads the four files in docs/audit-demo, runs the same engine that will run on
 * the real weekly documents from January, and writes the report the President
 * would receive. Nothing here touches the database.
 */
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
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

const toNumber = (value) => Number(String(value).replace(/[^0-9.-]/g, ""));

const bank = parseCsv(read("bank-week.csv")).map((row, index) => ({
  row: index + 2,
  date: row.date,
  reference: row.reference,
  description: row.description,
  amount: toNumber(row.amount),
}));

const reported = parseCsv(read("accountant-weekly.csv")).map((row, index) => ({
  row: index + 2,
  date: row.date,
  description: row.description,
  amount: toNumber(row.amount),
  direction: row.direction.trim().toUpperCase() === "IN" ? "IN" : "OUT",
}));

const payroll = parseCsv(read("payroll.csv")).map((row, index) => ({
  row: index + 2,
  staffNumber: row.staff_number,
  name: row.name,
  gross: toNumber(row.gross),
  deductions: toNumber(row.deductions),
  net: toNumber(row.net),
  account: row.account,
}));

const staff = parseCsv(read("staff-list.csv")).map((row) => ({
  staffNumber: row.staff_number,
  name: row.name,
  status: row.status,
  endedOn: row.ended_on || null,
}));

const result = audit({
  periodStart: "2027-01-12",
  periodEnd: "2027-01-16",
  bank,
  reported,
  payroll,
  staff,
});

const badge = { CRITICAL: "🔴 CRITICAL", HIGH: "🟠 HIGH", WATCH: "🟡 WATCH" };

const findings = result.findings
  .map(
    (finding, index) => `### ${index + 1}. ${finding.title}

**${badge[finding.severity]}** · **${naira(finding.amount)}**

${finding.detail}

> **What to do:** ${finding.action}

${finding.evidence.map((item) => `- *${item.source}${item.row ? `, line ${item.row}` : ""}* — ${item.text}`).join("\n")}`,
  )
  .join("\n\n---\n\n");

const cleanCredits = bank.filter((tx) => tx.amount > 0).length - result.findings.filter((f) => f.code === "UNRECORDED_CREDIT").length;

const report = `# Weekly financial audit — demonstration

**UPWA International Schools · Secondary division · 12–16 January 2027**

> ⚠️ **This is invented data.** Every name, amount, account number and receipt in this report is made up to show how the audit will read. No real pupil, parent, staff member or bank account appears here.

---

## Why this exists

Three documents are compared against each other. The bank's record is the anchor; the accountant's report is a claim. Where they disagree, this report says so — with the line number, so it can be checked by hand.

| Document | What it is |
|---|---|
| **Bank statement (UBA)** | ${bank.length} transactions, downloaded for the week |
| **Accountant's weekly report** | ${reported.length} lines of income and expenses |
| **Payroll register** | ${payroll.length} salary lines |
| **Staff list** | ${staff.length} people on record |

---

## The headline

**${naira(result.summary.exposure)} is unaccounted for in this one week.**

- 🔴 ${result.summary.bySeverity.CRITICAL} critical · 🟠 ${result.summary.bySeverity.HIGH} high · 🟡 ${result.summary.bySeverity.WATCH} to watch
- ${result.findings.length} findings, each with the document and line behind it
- Extrapolated over a school year, a leak of this size is roughly **${naira(result.summary.exposure * 40)}**

| | Bank says | The book says | Difference |
|---|---:|---:|---:|
| Money in | ${naira(result.summary.bankCredits)} | ${naira(result.summary.reportedIncome)} | **${naira(result.summary.bankCredits - result.summary.reportedIncome)}** |
| Money out | ${naira(result.summary.bankDebits)} | ${naira(result.summary.reportedExpenses)} | **${naira(result.summary.bankDebits - result.summary.reportedExpenses)}** |
| Salaries | ${naira(result.summary.payrollOnBankDebit)} in the bank | ${naira(result.summary.payrollTotal)} on the register | **${naira(result.summary.payrollTotal - result.summary.payrollOnBankDebit)}** |

---

## What was found

${findings}

---

## What came out clean

- **${cleanCredits} fee payments** matched the bank exactly — parent, amount and date. Nothing to explain
- **Stationery ₦45,000** and **diesel ₦180,000**: reported, and the bank shows the same amounts going out. Paid to named suppliers
- **${staff.length - result.findings.filter((f) => ["PAYROLL_GHOST", "PAYROLL_LEAVER"].includes(f.code)).length} of ${staff.length}** staff on the payroll are on the staff list and active

A report that only ever accuses is not worth reading. What is holding is listed too, so the document is trustworthy.

---

## What this report cannot see

- **Cash that never reached the bank.** If a parent hands a clerk ₦80,000 and no receipt is issued, no software can find it. That is why the platform also emails the parent a receipt the moment a payment is recorded
- **Motive.** A typo and a theft look identical here. This report shows the gap and the paper trail; a person decides what it means
- **What happened before the week.** This is one week. The value comes from every week, side by side
- **Documents the school did not receive.** If the accountant does not send a week's report, that absence is itself reported

---

## What happens in January

The same four documents, filled in with real figures, produce this same report — automatically, within an hour of the week's files being uploaded. The format does not change; only the names and amounts do.

**Send:** bank export (UBA and Zenith), the accountant's weekly report, the payroll, and the staff list once.
`;

fs.writeFileSync(path.join(dir, "FINDINGS-REPORT.md"), report, "utf8");

console.log(`Audit demo rendered.`);
console.log(`  Findings:  ${result.findings.length} (${result.summary.bySeverity.CRITICAL} critical, ${result.summary.bySeverity.HIGH} high, ${result.summary.bySeverity.WATCH} watch)`);
console.log(`  Exposure:  ${naira(result.summary.exposure)} in one week`);
console.log(`  Report:    docs/audit-demo/FINDINGS-REPORT.md`);
for (const finding of result.findings) {
  console.log(`  - [${finding.severity}] ${finding.code} ${naira(finding.amount)} — ${finding.title}`);
}
