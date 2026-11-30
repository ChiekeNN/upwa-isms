import type {
  DemoData,
  FamilyReport,
  Guardian,
  Invoice,
  Message,
  Payment,
  SchoolEvent,
  Student,
} from "./types";
import { gradeFor, invoiceTotal, scoreTotal } from "./format";

export function familyChildren(data: DemoData, guardianId: string) {
  return data.guardians.some((g) => g.id === guardianId)
    ? data.students.filter((s) => s.guardianId === guardianId)
    : [];
}
export function familyInvoices(data: DemoData, guardianId: string) {
  const ids = new Set(familyChildren(data, guardianId).map((s) => s.id));
  return data.invoices.filter((i) => ids.has(i.studentId));
}
export function invoiceOutstanding(invoice: Invoice, payments: Payment[]) {
  return Math.max(
    0,
    invoiceTotal(invoice) -
      payments
        .filter(
          (p) =>
            p.invoiceId === invoice.id &&
            p.studentId === invoice.studentId &&
            p.status === "CONFIRMED",
        )
        .reduce((sum, p) => sum + p.amount, 0),
  );
}
export function isEarlyYears(student: Student) {
  return ["Crèche", "Pre-Nursery", "Nursery 1", "Nursery 2"].includes(
    student.className,
  );
}
export function makeFamilyReport(
  data: DemoData,
  student: Student,
  at = new Date().toISOString(),
): FamilyReport {
  const early = isEarlyYears(student);
  const marks = data.scores.filter(
    (s) =>
      s.studentId === student.id &&
      s.session === data.settings.session &&
      s.term === data.settings.currentTerm,
  );
  return {
    id: `report-${student.id}-${data.settings.session}-${data.settings.currentTerm}`,
    studentId: student.id,
    session: data.settings.session,
    term: data.settings.currentTerm,
    publishedAt: at,
    publishedBy: "School administrator (demonstration)",
    studentName: `${student.firstName} ${student.lastName}`,
    className: `${student.className} ${student.arm}`,
    kind: early ? "DEVELOPMENTAL" : "NUMERIC",
    rows: early
      ? []
      : marks.map((s) => ({
          subject:
            data.subjects.find((subject) => subject.id === s.subjectId)?.name ??
            "Subject",
          score: scoreTotal(s),
          grade: gradeFor(scoreTotal(s), data.settings.grading).grade,
        })),
    comment: early
      ? "A developmental assessment has not been entered. Please contact the class teacher."
      : "Published school report. Please discuss progress and next steps with the class teacher.",
  };
}
/** Sample publications are snapshots, not live gradebook access. Old demo data upgrades once. */
export function initialiseFamilyData(
  data: Omit<DemoData, "familyReports" | "familyRequests" | "paymentBatches" | "reconciliationReviews" | "financeCorrections" | "bankSettlements" | "pickupAuthorisations" | "pickupHandovers" | "consentSlips" | "consentResponses" | "consentReminders" | "reportSubmissions"> &
    Partial<Pick<DemoData, "familyReports" | "familyRequests" | "paymentBatches" | "reconciliationReviews" | "financeCorrections" | "bankSettlements" | "pickupAuthorisations" | "pickupHandovers" | "consentSlips" | "consentResponses" | "consentReminders" | "reportSubmissions">>,
): DemoData {
  if (data.familyRequests && data.familyReports && data.paymentBatches && data.reconciliationReviews && data.financeCorrections && data.bankSettlements && data.pickupAuthorisations && data.pickupHandovers && data.consentSlips && data.consentResponses && data.consentReminders && data.reportSubmissions) return data as DemoData;
  const seen = new Set<string>();
  const sample = data.students.filter((s) => {
    if (seen.has(s.guardianId) || isEarlyYears(s)) return false;
    seen.add(s.guardianId);
    return true;
  });
  return {
    ...data,
    reportSubmissions: data.reportSubmissions ?? [],
    consentSlips: data.consentSlips ?? [],
    consentResponses: data.consentResponses ?? [],
    consentReminders: data.consentReminders ?? [],
    pickupAuthorisations: data.pickupAuthorisations ?? [],
    pickupHandovers: data.pickupHandovers ?? [],
    bankSettlements: data.bankSettlements ?? [],
    financeCorrections: data.financeCorrections ?? [],
    reconciliationReviews: data.reconciliationReviews ?? [],
    paymentBatches: data.paymentBatches ?? [],
    familyRequests: data.familyRequests ?? [],
    familyReports:
      data.familyReports ??
      sample.map((s) =>
        makeFamilyReport({ ...data, familyRequests: [], familyReports: [], paymentBatches: [], reconciliationReviews: [], financeCorrections: [], bankSettlements: [], pickupAuthorisations: [], pickupHandovers: [], consentSlips: [], consentResponses: [], consentReminders: [], reportSubmissions: [] }, s),
      ),
  };
}
export function parentNoticeVisible(
  message: Message,
  children: Student[],
  outstanding: number,
) {
  if (message.status !== "SENT" || !children.length) return false;
  switch (message.audience) {
    case "All parents and guardians":
      return true;
    case "Parents with a balance":
    case "Parents with an outstanding balance":
      return outstanding > 0;
    case "Parents of Crèche & Nursery pupils":
      return children.some(isEarlyYears);
    case "Parents of Primary pupils":
      return children.some((s) => s.className.startsWith("Primary"));
    case "Parents of JSS pupils":
      return children.some((s) => s.className.startsWith("JSS"));
    case "Parents of SSS 3 candidates":
      return children.some((s) => s.className === "SSS 3");
    default:
      return false;
  }
}
export function familyEventVisible(event: SchoolEvent) {
  return /^(All pupils|All classes|Parents and guardians|Parents, pupils and invited guests|All pupils and parents)$/i.test(
    event.audience.trim(),
  );
}
export function validateFamilyTransfer(
  data: DemoData,
  guardian: Guardian,
  invoiceId: string,
  amount: number,
  reference: string,
) {
  const invoice = familyInvoices(data, guardian.id).find(
    (i) => i.id === invoiceId,
  );
  if (!invoice) throw new Error("Choose an invoice belonging to this family.");
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 100000000 ||
    Math.abs(amount * 100 - Math.round(amount * 100)) > 0.00001
  )
    throw new Error("Enter a valid amount with up to two decimal places.");
  if (reference.trim().length < 3 || reference.length > 160)
    throw new Error("Enter the bank transaction reference (3–160 characters).");
  if (
    data.payments.some(
      (p) =>
        p.reference.trim().toLowerCase() === reference.trim().toLowerCase(),
    )
  )
    throw new Error(
      "This reference is already recorded. Check payment history or contact Fees; do not submit it twice.",
    );
  return invoice;
}
