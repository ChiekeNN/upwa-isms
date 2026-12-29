/**
 * The audit engine.
 *
 * Reads three documents a school already has — the bank's own record, the
 * accountant's reported figures, and the payroll — and reports where they
 * cannot all be true at once.
 *
 * Two rules decide everything here:
 *
 *  1. The bank is the anchor. A figure the bursar wrote is a claim; a figure
 *     the bank reported is evidence.
 *  2. The engine never names intent. It reports money that is unaccounted for
 *     and points at the page and row. A human decides what it means.
 *
 * It is deliberately pure: no database, no network. The same functions run on
 * the demo files in docs/audit-demo and, from January, on the real weekly
 * documents.
 */

export type BankTransaction = {
  row: number;
  date: string;
  reference: string;
  description: string;
  /** Positive for money in, negative for money out. */
  amount: number;
};

export type ReportedLine = {
  row: number;
  date: string;
  description: string;
  amount: number;
  direction: "IN" | "OUT";
};

export type PayrollLine = {
  row: number;
  staffNumber: string;
  name: string;
  gross: number;
  deductions: number;
  net: number;
  account: string;
};

export type StaffRecord = {
  staffNumber: string;
  name: string;
  status: string;
  endedOn: string | null;
};

export type Severity = "CRITICAL" | "HIGH" | "WATCH";

export type Evidence = { source: string; row: number; text: string };

export type Finding = {
  id: string;
  code: string;
  severity: Severity;
  title: string;
  amount: number;
  detail: string;
  action: string;
  evidence: Evidence[];
  /**
   * Two findings describing the same money carry the same key, so the total at
   * the top of the report does not count one debt twice.
   */
  moneyKey?: string;
};

export type AuditInput = {
  periodStart: string;
  periodEnd: string;
  bank: BankTransaction[];
  reported: ReportedLine[];
  payroll: PayrollLine[];
  staff: StaffRecord[];
};

export type AuditResult = {
  findings: Finding[];
  summary: {
    flaggedTotal: number;
    /** What a person would actually go and recover or explain. */
    exposure: number;
    doubleCounted: number;
    bySeverity: Record<Severity, number>;
    bankCredits: number;
    reportedIncome: number;
    bankDebits: number;
    reportedExpenses: number;
    payrollTotal: number;
    payrollOnBankDebit: number;
  };
};

const round = (value: number) => Math.round(value);

/** Amounts pair when they are the same money to the naira. */
function sameMoney(a: number, b: number): boolean {
  return round(a) === round(b);
}

const individualPayee = (text: string) => /personal|individual|own account/i.test(text);
const cashLike = (text: string) => /cash|deposit|teller|withdrawal/i.test(text);

/**
 * Pairs two lists by amount, oldest first. Anything left on either side is a
 * discrepancy: money the bank has and the book does not, or the reverse.
 */
function pair<B extends { row: number; amount: number }, R extends { row: number; amount: number }>(
  bankRows: B[],
  reportedRows: R[],
): { unmatchedBank: B[]; unmatchedReported: R[] } {
  const used = new Set<number>();
  const unmatchedBank: B[] = [];

  for (const bank of bankRows) {
    const hit = reportedRows.find((line) => !used.has(line.row) && sameMoney(line.amount, bank.amount));
    if (hit) used.add(hit.row);
    else unmatchedBank.push(bank);
  }
  return { unmatchedBank, unmatchedReported: reportedRows.filter((line) => !used.has(line.row)) };
}

export function audit(input: AuditInput): AuditResult {
  const findings: Finding[] = [];

  /* ---------------------------------------------------------------- */
  /* Money in — bank credits against the accountant's receipts         */
  /* ---------------------------------------------------------------- */

  const inward = pair(
    input.bank.filter((tx) => tx.amount > 0),
    input.reported.filter((line) => line.direction === "IN").map((line) => ({ ...line, amount: Math.abs(line.amount) })),
  );

  for (const tx of inward.unmatchedBank) {
    const cash = cashLike(`${tx.reference} ${tx.description}`);
    findings.push({
      id: `unrecorded-credit-${tx.row}`,
      code: "UNRECORDED_CREDIT",
      severity: cash ? "CRITICAL" : "HIGH",
      title: cash ? "Cash reached the bank with no receipt behind it" : "Money reached the bank that the book does not show",
      amount: round(tx.amount),
      detail: `${tx.date}: ${tx.description} — ₦${round(tx.amount).toLocaleString("en-NG")} credited to the school account, with no matching line in the accountant's report.${cash ? " A cash deposit with no payer named cannot be traced to a pupil." : ""}`,
      action: "Ask the bursary which pupil paid this, and where the receipt is. If there is no receipt, money was received and not recorded.",
      evidence: [{ source: "Bank statement", row: tx.row, text: `${tx.date} · ${tx.reference} · ${tx.description} · +₦${round(tx.amount).toLocaleString("en-NG")}` }],
    });
  }

  for (const line of inward.unmatchedReported) {
    findings.push({
      id: `missing-from-bank-${line.row}`,
      code: "MISSING_FROM_BANK",
      severity: "CRITICAL",
      title: "The book records money the bank never received",
      amount: round(line.amount),
      detail: `${line.date}: the accountant reports ₦${round(line.amount).toLocaleString("en-NG")} received (${line.description}), but no credit of that amount appears in the bank record for this period.`,
      action: "Produce the teller slip or transfer advice. If none exists, the receipt was written without money behind it.",
      evidence: [{ source: "Accountant's report", row: line.row, text: `${line.date} · ${line.description} · ₦${round(line.amount).toLocaleString("en-NG")}` }],
    });
  }

  /* ---------------------------------------------------------------- */
  /* Money out — bank debits against the reported expenses             */
  /* ---------------------------------------------------------------- */

  const outward = pair(
    input.bank.filter((tx) => tx.amount < 0).map((tx) => ({ ...tx, amount: Math.abs(tx.amount) })),
    input.reported.filter((line) => line.direction === "OUT").map((line) => ({ ...line, amount: Math.abs(line.amount) })),
  );

  const debitFindings: Finding[] = outward.unmatchedBank.map((tx) => ({
    id: `unexplained-debit-${tx.row}`,
    code: "UNEXPLAINED_DEBIT",
    severity: "HIGH" as Severity,
    title: individualPayee(tx.description) ? "School money paid into an individual's account" : "Money left the bank that no expense explains",
    amount: round(tx.amount),
    detail: `${tx.date}: ${tx.description} — ₦${round(tx.amount).toLocaleString("en-NG")} left the school account and no line in the accountant's expense report accounts for it.`,
    action: individualPayee(tx.description)
      ? "Ask who the beneficiary is, why the school paid a person rather than a supplier, and where the invoice is."
      : "Ask for the invoice, the approval and the payee before the next payment run.",
    evidence: [{ source: "Bank statement", row: tx.row, text: `${tx.date} · ${tx.reference} · ${tx.description} · −₦${round(tx.amount).toLocaleString("en-NG")}` }],
  }));
  const consumedDebits = new Set<string>();

  for (const line of outward.unmatchedReported) {
    findings.push({
      id: `unmatched-expense-${line.row}`,
      code: "EXPENSE_NOT_PAID",
      severity: "WATCH",
      title: "The book reports a payment the bank never made",
      amount: round(line.amount),
      detail: `${line.date}: the accountant reports ₦${round(line.amount).toLocaleString("en-NG")} paid out (${line.description}), but no matching debit appears in the bank record.`,
      action: "Confirm whether this was paid in cash, or whether the expense was written up without payment.",
      evidence: [{ source: "Accountant's report", row: line.row, text: `${line.date} · ${line.description} · ₦${round(line.amount).toLocaleString("en-NG")}` }],
    });
  }

  /* ---------------------------------------------------------------- */
  /* Payroll — against the people who actually work there              */
  /* ---------------------------------------------------------------- */

  const staffByNumber = new Map(input.staff.map((person) => [person.staffNumber.trim().toLowerCase(), person]));
  const staffByName = new Map(input.staff.map((person) => [person.name.trim().toLowerCase(), person]));
  const seenStaffThisRun = new Set<string>();
  const accountsSeen = new Map<string, string[]>();

  for (const line of input.payroll) {
    const key = line.staffNumber.trim().toLowerCase();
    const person = key ? staffByNumber.get(key) : staffByName.get(line.name.trim().toLowerCase());

    if (!person) {
      // The strongest case: a salary paid to nobody, and the same money leaving
      // the bank as a transfer to an individual. One debt, two proofs.
      const transfer = outward.unmatchedBank.find(
        (tx) => !consumedDebits.has(`unexplained-debit-${tx.row}`) && sameMoney(tx.amount, line.net) && individualPayee(tx.description),
      );
      if (transfer) consumedDebits.add(`unexplained-debit-${transfer.row}`);

      findings.push({
        id: `payroll-ghost-${line.row}`,
        code: "PAYROLL_GHOST",
        severity: "CRITICAL",
        title: transfer ? "A salary paid to nobody — and the same money sent to a person" : "Salary paid to somebody who is not on the staff list",
        amount: round(Math.abs(line.net)),
        detail: `${line.name}${line.staffNumber ? ` (${line.staffNumber})` : " (no staff number)"} was paid ₦${round(Math.abs(line.net)).toLocaleString("en-NG")} net in this run. No such person appears on the staff list, by number or by name.${transfer ? ` A transfer of exactly ₦${round(transfer.amount).toLocaleString("en-NG")} to a personal account left the bank on ${transfer.date}.` : ""}`,
        action: "Stop the next run for this payee. Ask who approved the addition, where the person works, and whose account received the money.",
        evidence: [
          { source: "Payroll", row: line.row, text: `${line.staffNumber || "(blank)"} · ${line.name} · net ₦${round(line.net).toLocaleString("en-NG")} · ${line.account}` },
          ...(transfer ? [{ source: "Bank statement", row: transfer.row, text: `${transfer.date} · ${transfer.reference} · ${transfer.description} · −₦${round(transfer.amount).toLocaleString("en-NG")}` }] : []),
        ],
        moneyKey: `payee|${line.name.trim().toLowerCase()}|${round(Math.abs(line.net))}`,
      });
    } else if (person.status.toUpperCase() !== "ACTIVE") {
      findings.push({
        id: `payroll-leaver-${line.row}`,
        code: "PAYROLL_LEAVER",
        severity: "CRITICAL",
        title: "Salary still paid to somebody who has left",
        amount: round(Math.abs(line.net)),
        detail: `${person.name} is recorded as ${person.status}${person.endedOn ? ` since ${person.endedOn}` : ""}, yet ₦${round(Math.abs(line.net)).toLocaleString("en-NG")} net was paid to them in this run.`,
        action: "Recover the payment, and ask who kept the name on the payroll after the exit.",
        evidence: [
          { source: "Payroll", row: line.row, text: `${line.staffNumber} · ${line.name} · net ₦${round(line.net).toLocaleString("en-NG")}` },
          { source: "Staff list", row: 0, text: `${person.name} · ${person.status}${person.endedOn ? ` · ended ${person.endedOn}` : ""}` },
        ],
      });
    }

    if (key && seenStaffThisRun.has(key)) {
      findings.push({
        id: `payroll-duplicate-${line.row}`,
        code: "PAYROLL_DUPLICATE",
        severity: "HIGH",
        title: "The same staff member paid twice in one run",
        amount: round(Math.abs(line.net)),
        detail: `${line.name} (${line.staffNumber}) appears more than once in this payroll at ₦${round(Math.abs(line.net)).toLocaleString("en-NG")} net each time.`,
        action: "Confirm which line is the real salary, and recover the second payment.",
        evidence: [{ source: "Payroll", row: line.row, text: `${line.staffNumber} · ${line.name} · net ₦${round(line.net).toLocaleString("en-NG")}` }],
      });
    }
    if (key) seenStaffThisRun.add(key);

    if (line.account && line.staffNumber) {
      const holders = accountsSeen.get(line.account) ?? [];
      const other = holders.find((name) => name !== line.name);
      if (other) {
        findings.push({
          id: `payroll-shared-account-${line.row}`,
          code: "PAYROLL_SHARED_ACCOUNT",
          severity: "HIGH",
          title: "Two staff salaries paid into one bank account",
          amount: round(Math.abs(line.net)),
          detail: `${line.name} and ${other} are both paid into account ${line.account}. Two salaries into one account is how a name that does no work is kept alive.`,
          action: "Check that both people exist and both work here. If one is not real, the account holder is the person to ask.",
          evidence: [{ source: "Payroll", row: line.row, text: `${line.name} · ${line.account} · net ₦${round(line.net).toLocaleString("en-NG")}` }],
        });
      }
      accountsSeen.set(line.account, [...holders, line.name]);
    }

    if (round(line.net) !== round(line.gross) - round(line.deductions)) {
      const gap = Math.abs(round(line.gross) - round(line.deductions) - round(line.net));
      findings.push({
        id: `payroll-arithmetic-${line.row}`,
        code: "PAYROLL_ARITHMETIC",
        severity: "WATCH",
        title: "A salary line does not add up",
        amount: gap,
        detail: `${line.name}: gross ₦${round(line.gross).toLocaleString("en-NG")} less deductions ₦${round(line.deductions).toLocaleString("en-NG")} should be ₦${(round(line.gross) - round(line.deductions)).toLocaleString("en-NG")}, but ₦${round(line.net).toLocaleString("en-NG")} was paid — ₦${gap.toLocaleString("en-NG")} unexplained.`,
        action: "Correct the line, or produce the deduction schedule that explains the difference.",
        evidence: [{ source: "Payroll", row: line.row, text: `${line.name} · gross ${line.gross} · deductions ${line.deductions} · net ${line.net}` }],
      });
    }
  }

  for (const finding of debitFindings) {
    if (!consumedDebits.has(finding.id)) findings.push(finding);
  }

  /* ---------------------------------------------------------------- */
  /* The headline: count each naira once                               */
  /* ---------------------------------------------------------------- */

  const seenMoney = new Set<string>();
  let flaggedTotal = 0;
  let exposure = 0;
  let doubleCounted = 0;

  for (const finding of findings) {
    flaggedTotal += finding.amount;
    if (finding.moneyKey) {
      if (seenMoney.has(finding.moneyKey)) { doubleCounted += finding.amount; continue; }
      seenMoney.add(finding.moneyKey);
    }
    exposure += finding.amount;
  }

  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  return {
    findings: findings.sort((a, b) => b.amount - a.amount),
    summary: {
      flaggedTotal,
      exposure,
      doubleCounted,
      bySeverity: {
        CRITICAL: findings.filter((f) => f.severity === "CRITICAL").length,
        HIGH: findings.filter((f) => f.severity === "HIGH").length,
        WATCH: findings.filter((f) => f.severity === "WATCH").length,
      },
      bankCredits: sum(input.bank.filter((tx) => tx.amount > 0).map((tx) => tx.amount)),
      reportedIncome: sum(input.reported.filter((line) => line.direction === "IN").map((line) => Math.abs(line.amount))),
      bankDebits: sum(input.bank.filter((tx) => tx.amount < 0).map((tx) => Math.abs(tx.amount))),
      reportedExpenses: sum(input.reported.filter((line) => line.direction === "OUT").map((line) => Math.abs(line.amount))),
      payrollTotal: sum(input.payroll.map((line) => Math.abs(line.net))),
      payrollOnBankDebit: sum(
        input.bank
          .filter((tx) => tx.amount < 0 && /salar|payroll|staff/i.test(`${tx.description} ${tx.reference}`))
          .map((tx) => Math.abs(tx.amount)),
      ),
    },
  };
}

/** Minimal CSV reader: quoted fields, CRLF, blank lines ignored. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
      continue;
    }
    if (char === '"') { quoted = true; continue; }
    if (char === ",") { row.push(field); field = ""; continue; }
    if (char === "\n") { row.push(field); rows.push(row); row = []; field = ""; continue; }
    if (char === "\r") continue;
    field += char;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }

  const cleaned = rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
  if (cleaned.length === 0) return [];
  const header = cleaned[0].map((cell) => cell.trim().toLowerCase());
  return cleaned.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    header.forEach((name, index) => { record[name] = (cells[index] ?? "").trim(); });
    return record;
  });
}

export function naira(value: number): string {
  return `₦${round(Math.abs(value)).toLocaleString("en-NG")}`;
}
