import type { DemoData, ReportSubmission, Staff } from "./types";
import { subjectsForClass } from "./seed";
import { isEarlyYears, makeFamilyReport } from "./family";
export const reportTeachers = (data: DemoData) =>
  data.staff.filter(
    (s) =>
      s.status === "ACTIVE" &&
      ["Class Teacher", "Subject Teacher"].includes(s.role),
  );
export const reportReviewers = (data: DemoData) =>
  data.staff.filter(
    (s) =>
      s.status === "ACTIVE" &&
      [
        "Head Teacher",
        "Principal",
        "Vice Principal",
        "UPWA President",
        "UPWA Vice President",
      ].includes(s.role),
  );
export const reportPublishers = (data: DemoData) =>
  data.staff.filter(
    (s) =>
      s.status === "ACTIVE" &&
      (["Administrator"].includes(s.role) ||
        reportReviewers(data).some((r) => r.id === s.id)),
  );
const name = (s: Staff) => `${s.firstName} ${s.lastName} (${s.id})`;
export function reportSource(data: DemoData, studentId: string) {
  const s = data.students.find((s) => s.id === studentId);
  if (!s || s.status !== "ACTIVE") throw new Error("Choose an active pupil.");
  const subjects = subjectsForClass(data.subjects, s.className).sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const marks = data.scores
    .filter(
      (row) =>
        row.studentId === s.id &&
        row.session === data.settings.session &&
        row.term === data.settings.currentTerm,
    )
    .map(({ subjectId, className, arm, ca1, ca2, exam }) => ({
      subjectId,
      className,
      arm,
      ca1,
      ca2,
      exam,
    }))
    .sort((a, b) => a.subjectId.localeCompare(b.subjectId));
  if (!isEarlyYears(s)) {
    if (
      !Number.isFinite(data.settings.caMax) ||
      !Number.isFinite(data.settings.examMax) ||
      data.settings.caMax < 0 ||
      data.settings.examMax < 0 ||
      !data.settings.grading.length ||
      data.settings.grading.some((b) => !Number.isFinite(b.min))
    )
      throw new Error(
        "Correct the grading configuration before submitting a numeric report.",
      );
    if (
      !subjects.length ||
      marks.length !== subjects.length ||
      new Set(marks.map((m) => m.subjectId)).size !== marks.length ||
      subjects.some((subject) => !marks.some((m) => m.subjectId === subject.id))
    )
      throw new Error(
        "Complete every current-class subject in the saved gradebook, with one mark row per subject, before submitting.",
      );
    if (
      marks.some(
        (m) =>
          m.className !== s.className ||
          m.arm !== s.arm ||
          ![m.ca1, m.ca2, m.exam].every(Number.isFinite) ||
          m.ca1 < 0 ||
          m.ca2 < 0 ||
          m.exam < 0 ||
          m.ca1 > data.settings.caMax ||
          m.ca2 > data.settings.caMax ||
          m.exam > data.settings.examMax,
      )
    )
      throw new Error(
        "Saved scores contain invalid component values or a different class/arm. Correct the gradebook first.",
      );
  }
  return JSON.stringify({
    student: {
      id: s.id,
      firstName: s.firstName,
      otherName: s.otherName,
      lastName: s.lastName,
      className: s.className,
      arm: s.arm,
      guardianId: s.guardianId,
      status: s.status,
    },
    session: data.settings.session,
    term: data.settings.currentTerm,
    grading: data.settings.grading,
    caMax: data.settings.caMax,
    examMax: data.settings.examMax,
    subjects: isEarlyYears(s) ? [] : subjects,
    marks: isEarlyYears(s) ? [] : marks,
  });
}
export function reportSubmissionCurrent(
  data: DemoData,
  submission: ReportSubmission,
) {
  try {
    return (
      reportSource(data, submission.studentId) === submission.sourceSnapshot
    );
  } catch {
    return false;
  }
}
export type ReportAction =
  | {
      type: "SUBMIT_REPORT";
      id: string;
      studentId: string;
      staffId: string;
      comment: string;
    }
  | {
      type: "REVIEW_REPORT";
      id: string;
      staffId: string;
      decision: "APPROVE" | "RETURN";
      note: string;
    }
  | { type: "PUBLISH_REPORT"; id: string; staffId: string; confirmed: boolean };
export function applyReportApproval(
  data: DemoData,
  action: ReportAction,
  now = new Date().toISOString(),
): DemoData {
  const submissions = data.reportSubmissions ?? [];
  if (action.type === "SUBMIT_REPORT") {
    const teacher = reportTeachers(data).find((s) => s.id === action.staffId);
    if (!teacher)
      throw new Error(
        "Choose an active class/subject teacher as the simulated submitter.",
      );
    if (!action.id || submissions.some((s) => s.id === action.id))
      throw new Error("This submission already exists.");
    if (action.comment.trim().length < 20 || action.comment.length > 2000)
      throw new Error(
        "Enter a teacher comment / developmental assessment of 20–2,000 characters.",
      );
    if (
      submissions.some(
        (s) =>
          s.studentId === action.studentId &&
          s.session === data.settings.session &&
          s.term === data.settings.currentTerm &&
          ["SUBMITTED", "APPROVED"].includes(s.status),
      )
    )
      throw new Error(
        "An in-progress version already exists. Review or return it before submitting another version.",
      );
    const sourceSnapshot = reportSource(data, action.studentId),
      student = data.students.find((s) => s.id === action.studentId)!;
    const prior = submissions.filter(
      (s) =>
        s.studentId === student.id &&
        s.session === data.settings.session &&
        s.term === data.settings.currentTerm,
    );
    const legacy = data.familyReports.filter(
      (r) =>
        r.studentId === student.id &&
        r.session === data.settings.session &&
        r.term === data.settings.currentTerm,
    );
    const version =
      Math.max(
        0,
        ...prior.map((s) => s.version),
        ...legacy.map((r) => r.version ?? 1),
      ) + 1;
    const snapshot = {
      ...makeFamilyReport(data, student, now),
      id: `publication-${action.id}`,
      publishedAt: "",
      publishedBy: "",
      comment: action.comment.trim(),
      workflowId: action.id,
      version,
    };
    const submission: ReportSubmission = {
      id: action.id,
      studentId: student.id,
      session: data.settings.session,
      term: data.settings.currentTerm,
      version,
      status: "SUBMITTED",
      snapshot,
      sourceSnapshot,
      submittedAt: now,
      submittedBy: name(teacher),
      submittedByStaffId: teacher.id,
      history: [
        {
          at: now,
          by: name(teacher),
          action: "SUBMITTED",
          note: "Saved report snapshot submitted for academic review; not visible to families.",
        },
      ],
    };
    return { ...data, reportSubmissions: [submission, ...submissions] };
  }
  const submission = submissions.find((s) => s.id === action.id);
  if (!submission) throw new Error("Report submission not found.");
  if (action.type === "REVIEW_REPORT") {
    const reviewer = reportReviewers(data).find((s) => s.id === action.staffId);
    if (!reviewer || reviewer.id === submission.submittedByStaffId)
      throw new Error(
        "Choose an active academic reviewer different from the submitting teacher.",
      );
    if (
      action.note.trim().length < 10 ||
      action.note.length > 2000 ||
      !["APPROVE", "RETURN"].includes(action.decision)
    )
      throw new Error(
        "Choose a decision and enter a review/correction note of 10–2,000 characters.",
      );
    if (
      (action.decision === "RETURN" &&
        !["SUBMITTED", "APPROVED"].includes(submission.status)) ||
      (action.decision === "APPROVE" && submission.status !== "SUBMITTED")
    )
      throw new Error("This version cannot be reviewed in its current state.");
    if (
      action.decision === "APPROVE" &&
      !reportSubmissionCurrent(data, submission)
    )
      throw new Error(
        "The saved grades, curriculum, pupil details or term changed. Return for corrections and submit a fresh version.",
      );
    const status =
      action.decision === "APPROVE"
        ? ("APPROVED" as const)
        : ("CHANGES_REQUESTED" as const);
    const reviewed = {
      ...submission,
      status,
      reviewedAt: now,
      reviewedBy: name(reviewer),
      reviewedByStaffId: reviewer.id,
      reviewNote: action.note.trim(),
      history: [
        ...submission.history,
        {
          at: now,
          by: name(reviewer),
          action: status,
          note: action.note.trim(),
        },
      ],
    };
    return {
      ...data,
      reportSubmissions: submissions.map((s) =>
        s.id === submission.id ? reviewed : s,
      ),
    };
  }
  if (action.type !== "PUBLISH_REPORT")
    throw new Error("Unknown report action.");
  const publisher = reportPublishers(data).find((s) => s.id === action.staffId);
  if (
    !publisher ||
    publisher.id === submission.submittedByStaffId ||
    submission.status !== "APPROVED" ||
    !submission.reviewedByStaffId ||
    action.confirmed !== true
  )
    throw new Error(
      "Publication requires an approved version, an eligible school publisher and confirmation of the approved snapshot.",
    );
  if (!reportSubmissionCurrent(data, submission))
    throw new Error(
      "The source changed after approval. Return this version for corrections; publication was blocked.",
    );
  const pupil = data.students.find((s) => s.id === submission.studentId);
  if (!pupil || !data.guardians.some((g) => g.id === pupil.guardianId))
    throw new Error(
      "Restore an existing linked guardian before publishing to the family.",
    );
  if (
    data.familyReports.some(
      (r) => r.workflowId === submission.id || r.id === submission.snapshot.id,
    )
  )
    throw new Error("This version is already published.");
  const publication = {
    ...submission.snapshot,
    publishedAt: now,
    publishedBy: name(publisher),
    approvedAt: submission.reviewedAt,
    approvedBy: submission.reviewedBy,
  };
  const published = {
    ...submission,
    status: "PUBLISHED" as const,
    publishedAt: now,
    publicationId: publication.id,
    history: [
      ...submission.history,
      {
        at: now,
        by: name(publisher),
        action: "PUBLISHED",
        note: "Approved immutable snapshot published to the Family Portal. Previous publications retained.",
      },
    ],
  };
  return {
    ...data,
    reportSubmissions: submissions.map((s) =>
      s.id === submission.id ? published : s,
    ),
    familyReports: [publication, ...data.familyReports],
  };
}
