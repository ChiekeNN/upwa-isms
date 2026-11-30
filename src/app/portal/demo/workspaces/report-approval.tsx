"use client";
import { useState } from "react";
import { useDemo } from "../store";
import { isEarlyYears } from "../family";
import {
  reportTeachers,
  reportReviewers,
  reportPublishers,
  reportSource,
  reportSubmissionCurrent,
} from "../report-approval";
import { downloadFamilyPdf } from "../family-downloads";
import { uid } from "../format";
import { Badge, Button, Card, inputClass } from "../ui";
export function ReportApprovalPanel({ studentId }: { studentId: string }) {
  const { data, commitReport, notify } = useDemo();
  const [teacherId, setTeacher] = useState(""),
    [reviewerId, setReviewer] = useState(""),
    [publisherId, setPublisher] = useState(""),
    [comment, setComment] = useState(""),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return null;
  const submissions = (data.reportSubmissions ?? []).filter(
      (s) => s.studentId === studentId,
    ),
    teachers = reportTeachers(data),
    reviewers = reportReviewers(data),
    publishers = reportPublishers(data),
    early = isEarlyYears(student);
  let sourceError = "";
  try {
    reportSource(data, studentId);
  } catch (e) {
    sourceError = (e as Error).message;
  }
  function submit() {
    const result = commitReport({
      type: "SUBMIT_REPORT",
      id: uid("report-review"),
      studentId,
      staffId: teacherId,
      comment,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setComment("");
    notify(
      "Report snapshot submitted for academic review",
      "success",
      "This version is not visible to families. The teacher comment and saved grades are retained in the submission.",
    );
  }
  function review(id: string, decision: "APPROVE" | "RETURN") {
    const result = commitReport({
      type: "REVIEW_REPORT",
      id,
      staffId: reviewerId,
      decision,
      note: notes[id] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      decision === "APPROVE"
        ? "Report version approved — not yet published"
        : "Report returned for corrections",
      "success",
      decision === "APPROVE"
        ? "An eligible school publisher must confirm the approved snapshot."
        : "Read the reviewer note, correct the gradebook/comment and submit a new version. The returned version remains in history.",
    );
  }
  function publish(id: string) {
    const result = commitReport({
      type: "PUBLISH_REPORT",
      id,
      staffId: publisherId,
      confirmed: checks[id] === true,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Approved report version published",
      "success",
      "Families can now view the saved publication. Older family publications are retained; no email or SMS was sent.",
    );
  }
  async function download(id: string) {
    const s = submissions.find((s) => s.id === id);
    if (!s) return;
    setBusy(true);
    setError("");
    try {
      await downloadFamilyPdf(
        "Report approval snapshot",
        [
          `${s.snapshot.studentName} / ${s.snapshot.className}`,
          `${s.session} / ${s.term} / version ${s.version}`,
          `Status: ${s.status}`,
          `Submitted by: ${s.submittedBy}`,
          `Reviewed by: ${s.reviewedBy ?? "Not reviewed"}`,
          `Review note: ${s.reviewNote ?? "None"}`,
          `Source status: ${s.status === "PUBLISHED" ? "Published snapshot retained" : reportSubmissionCurrent(data!, s) ? "Current" : "Changed - re-review required"}`,
          ...s.snapshot.rows.map(
            (r) => `${r.subject}: ${r.score} / ${r.grade}`,
          ),
          `Teacher comment / developmental assessment: ${s.snapshot.comment}`,
          ...s.history.map((h) => `${h.at} / ${h.by} / ${h.action}: ${h.note}`),
          "Demonstration roles only. This is not an authenticated signature or certified school report.",
        ],
        `report-review-${s.id}.pdf`,
      );
    } catch {
      setError("Could not generate the report review PDF.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="print:hidden">
      <h3 className="text-xl font-bold text-upwa-navy">
        Report-card approval workflow
      </h3>
      <p className="mt-2 text-sm text-slate-600">
        Teacher submits a saved snapshot → academic lead approves or returns
        corrections → school publishes the approved version. Families never see
        submitted/returned/approved-but-unpublished versions.
      </p>
      <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
        Browser-local demonstration only. Staff selectors simulate roles; they
        are not authentication or class-assignment permissions. No electronic
        signature, verified approval, PIN or notification is issued. Existing
        sample family reports are retained and labelled as earlier demonstration
        publications without recorded approval.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold">
          Submitting teacher
          <select
            aria-label="Report submitting teacher"
            className={`${inputClass} mt-1`}
            value={teacherId}
            onChange={(e) => setTeacher(e.target.value)}
          >
            <option value="">Select active teacher</option>
            {teachers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} · {s.role}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Academic reviewer
          <select
            aria-label="Report academic reviewer"
            className={`${inputClass} mt-1`}
            value={reviewerId}
            onChange={(e) => setReviewer(e.target.value)}
          >
            <option value="">Select academic lead</option>
            {reviewers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} · {s.role}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          School publisher
          <select
            aria-label="Report school publisher"
            className={`${inputClass} mt-1`}
            value={publisherId}
            onChange={(e) => setPublisher(e.target.value)}
          >
            <option value="">Select academic lead / administrator</option>
            {publishers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} · {s.role}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-4 block text-sm font-semibold">
        {early
          ? "Developmental assessment and teacher comment (no numeric ranking)"
          : "Teacher comment for this version"}
        <textarea
          aria-label="Report teacher comment"
          className={`${inputClass} mt-1`}
          rows={4}
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {sourceError && (
        <p role="status" className="mt-2 text-sm text-amber-900">
          {sourceError}
        </p>
      )}
      <Button
        className="mt-3"
        disabled={!teacherId || comment.trim().length < 20 || !!sourceError}
        onClick={submit}
      >
        Submit new report version for review
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 space-y-4">
        {submissions.length === 0 && (
          <p className="text-sm text-slate-500">
            No approval submissions for this pupil yet. New reports must pass
            this workflow before family publication.
          </p>
        )}
        {submissions.map((s) => {
          const current = reportSubmissionCurrent(data, s);
          return (
            <div key={s.id} className="rounded-xl border p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-bold">
                    Version {s.version} · {s.session} / {s.term}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    Submitted {s.submittedAt} by {s.submittedBy}
                  </p>
                </div>
                <Badge
                  tone={
                    s.status === "PUBLISHED"
                      ? "green"
                      : s.status === "CHANGES_REQUESTED"
                        ? "red"
                        : "orange"
                  }
                >
                  {s.status.replaceAll("_", " ")}
                </Badge>
              </div>
              {s.status !== "PUBLISHED" && !current && (
                <p className="mt-3 font-semibold text-amber-900">
                  Source grades, curriculum, pupil or term changed —
                  approval/publication is blocked. Return this version for
                  corrections and submit a fresh snapshot.
                </p>
              )}
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="font-semibold">
                  Saved{" "}
                  {s.snapshot.kind === "DEVELOPMENTAL"
                    ? "developmental assessment"
                    : "report snapshot"}{" "}
                  for review
                </p>
                {s.snapshot.rows.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {s.snapshot.rows.map((r, i) => (
                      <li key={i}>
                        {r.subject}: {r.score} · {r.grade}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 whitespace-pre-wrap">{s.snapshot.comment}</p>
              </div>
              {s.reviewNote && (
                <p className="mt-3">
                  <strong>
                    {s.status === "CHANGES_REQUESTED"
                      ? "Corrections requested"
                      : "Review note"}
                    :
                  </strong>{" "}
                  {s.reviewNote} · {s.reviewedBy}
                </p>
              )}
              {["SUBMITTED", "APPROVED"].includes(s.status) && (
                <>
                  <label className="mt-3 block font-semibold">
                    Academic review / correction note
                    <textarea
                      aria-label={`Report review note ${s.id}`}
                      className={`${inputClass} mt-1`}
                      maxLength={2000}
                      value={notes[s.id] ?? ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [s.id]: e.target.value })
                      }
                    />
                  </label>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {s.status === "SUBMITTED" && (
                      <Button
                        size="sm"
                        disabled={
                          !reviewerId ||
                          !current ||
                          (notes[s.id] ?? "").trim().length < 10
                        }
                        onClick={() => review(s.id, "APPROVE")}
                      >
                        Approve report version
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="dangerOutline"
                      disabled={
                        !reviewerId || (notes[s.id] ?? "").trim().length < 10
                      }
                      onClick={() => review(s.id, "RETURN")}
                    >
                      Return for corrections
                    </Button>
                  </div>
                </>
              )}
              {s.status === "APPROVED" && (
                <div className="mt-4 rounded-xl border border-upwa-blue-200 p-3">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Report publish confirmed ${s.id}`}
                      checked={checks[s.id] ?? false}
                      onChange={(e) =>
                        setChecks({ ...checks, [s.id]: e.target.checked })
                      }
                    />
                    I checked this approved snapshot and understand it will be
                    visible to this pupil’s linked family.
                  </label>
                  <Button
                    className="mt-3"
                    size="sm"
                    disabled={!publisherId || !checks[s.id] || !current}
                    onClick={() => publish(s.id)}
                  >
                    Publish approved report to family
                  </Button>
                </div>
              )}
              {s.status === "PUBLISHED" && (
                <p className="mt-3 text-xs text-slate-500">
                  Published {s.publishedAt} · Publication {s.publicationId}.
                  Later grade changes do not edit this version; submit a new
                  reviewed version for corrections.
                </p>
              )}
              <Button
                className="mt-3"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void download(s.id)}
              >
                Download review snapshot
              </Button>
              <details className="mt-3 text-xs text-slate-500">
                <summary className="cursor-pointer font-semibold">
                  Version / decision history
                </summary>
                {s.history.map((h, i) => (
                  <p key={i} className="mt-2">
                    {h.at} · {h.by} · {h.action}: {h.note}
                  </p>
                ))}
              </details>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
