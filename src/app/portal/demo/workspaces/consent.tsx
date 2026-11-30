"use client";
import { useState, type FormEvent } from "react";
import { useDemo } from "../store";
import {
  consentCandidates,
  consentRoster,
  consentToday,
  familyConsentSlips,
  latestConsentResponse,
} from "../consent";
import { fullName, uid } from "../format";
import { downloadFamilyPdf } from "../family-downloads";
import { Badge, Button, Card, inputClass } from "../ui";
import type { ConsentResponse, ConsentSlip, DemoData } from "../types";
const warning = (
  <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
    Demonstration only: selectable family/staff roles and typed names are not
    authenticated consent or a legal digital signature. No email/SMS is sent.
    Use fictional details; do not enter medical, custody or other sensitive
    information. No response is never treated as consent.
  </p>
);
const choiceText = (choice: string) =>
  ({
    AGREED: "Consent given",
    DECLINED: "Consent declined",
    ACKNOWLEDGED: "Read acknowledged — not consent",
    WITHDRAWN: "Consent withdrawn",
  })[choice] ?? "Awaiting response";
function slipLines(s: ConsentSlip) {
  return [
    `Type: ${s.kind === "CONSENT" ? "Specific consent request" : "Read acknowledgement only — not consent"}`,
    `Title: ${s.title}`,
    `WAT deadline (inclusive): ${s.deadline}`,
    `Status: ${s.status}`,
    s.body,
    "Browser-local demonstration only. Not authenticated or legally verified consent.",
  ];
}
async function rosterPdf(data: DemoData, slip: ConsentSlip) {
  const rows = consentRoster(data, slip);
  await downloadFamilyPdf(
    "Consent / acknowledgement register",
    [
      ...slipLines(slip),
      ...rows.flatMap((r) => [
        `${r.studentName} / ${r.className} / ${r.guardianName}`,
        `${r.current ? "Current family link" : "Family link unavailable — school follow-up required"} / ${choiceText(r.response?.choice ?? "")}`,
        r.response
          ? `${r.response.at} / ${r.response.signerName} / ${r.response.note}`
          : "No response; no permission implied.",
      ]),
    ],
    `consent-register-${slip.id}.pdf`,
  );
}
export function FamilyConsentPanel({
  guardianId,
  childId = "ALL",
}: {
  guardianId: string;
  childId?: string;
}) {
  const { data, commitConsent, notify } = useDemo();
  const [choices, setChoices] = useState<
      Record<string, ConsentResponse["choice"] | "">
    >({}),
    [names, setNames] = useState<Record<string, string>>({}),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  const slips = familyConsentSlips(data, guardianId, childId),
    today = consentToday(),
    guardian = data.guardians.find((g) => g.id === guardianId);
  function respond(slip: ConsentSlip, studentId: string, withdraw = false) {
    const key = `${slip.id}:${studentId}`,
      choice = withdraw
        ? "WITHDRAWN"
        : (choices[key] ?? (slip.kind === "CONSENT" ? "" : "ACKNOWLEDGED"));
    if (!choice) {
      setError(
        "Choose whether you agree or decline; consent is never selected by default.",
      );
      return;
    }
    const result = commitConsent({
      type: "RESPOND_CONSENT",
      id: uid("consent-response"),
      slipId: slip.id,
      studentId,
      guardianId,
      choice,
      signerName: names[key] ?? guardian?.fullName ?? "",
      note: notes[key] ?? "",
      confirmed: checks[key] === true,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setChecks({ ...checks, [key]: false });
    notify(
      withdraw ? "Consent withdrawal recorded" : "Family response recorded",
      "success",
      withdraw
        ? "Contact the school directly if an activity is imminent or has already happened. The earlier response remains in history."
        : "The school register is updated in this browser; no external message was sent.",
    );
  }
  async function download(slip: ConsentSlip) {
    setError("");
    setBusy(true);
    try {
      await downloadFamilyPdf(
        "Family consent / acknowledgement",
        [
          ...slipLines(slip),
          ...slip.recipients.flatMap((r) => {
            const response = latestConsentResponse(data!, slip.id, r.studentId);
            return [
              `Child: ${r.studentName}`,
              choiceText(response?.choice ?? ""),
              ...(response
                ? [`${response.at} / ${response.signerName}`, response.note]
                : []),
            ];
          }),
        ],
        `family-consent-${slip.id}.pdf`,
      );
    } catch {
      setError("Could not generate the family slip PDF.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-xl font-bold text-upwa-navy">
          Consent slips & acknowledgements
        </h3>
        <p className="mt-2 text-sm text-slate-600">
          Respond separately for each child. Giving consent and acknowledging
          that you read a notice are different actions. Deadlines use West
          Africa Time (WAT), through the end of the displayed date.
        </p>
        {warning}
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </Card>
      {!slips.length && (
        <Card>
          No published slips for this household and child selection. Drafts and
          slips addressed to other households are not shown.
        </Card>
      )}
      {slips.map((s) => (
        <Card key={s.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="text-lg font-bold text-upwa-navy">{s.title}</h4>
              <p className="mt-1 text-xs text-slate-500">
                {s.kind === "CONSENT"
                  ? "Specific consent request"
                  : "Read acknowledgement only — not consent"}{" "}
                · Deadline {s.deadline} WAT ·{" "}
                {s.status === "CLOSED"
                  ? "Closed"
                  : today > s.deadline
                    ? "Deadline passed"
                    : "Open"}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void download(s)}
            >
              Download family slip PDF
            </Button>
          </div>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{s.body}</p>
          {s.recipients.map((r) => {
            const key = `${s.id}:${r.studentId}`,
              latest = latestConsentResponse(data, s.id, r.studentId),
              closed = s.status === "CLOSED" || today > s.deadline,
              history = (data.consentResponses ?? []).filter(
                (h) =>
                  h.slipId === s.id &&
                  h.studentId === r.studentId &&
                  h.guardianId === guardianId,
              ),
              reminders = (data.consentReminders ?? []).filter(
                (m) => m.slipId === s.id && m.studentIds.includes(r.studentId),
              ),
              choice =
                choices[key] ?? (s.kind === "CONSENT" ? "" : "ACKNOWLEDGED");
            return (
              <div
                key={r.studentId}
                className="mt-4 rounded-xl border p-4 text-sm"
              >
                <p className="font-bold">
                  {r.studentName} · {r.className}
                </p>
                <p className="mt-1 font-semibold">
                  {choiceText(latest?.choice ?? "")}
                </p>
                {latest && (
                  <p className="mt-1 text-xs text-slate-500">
                    Recorded {latest.at} · {latest.signerName}
                  </p>
                )}
                {closed && (
                  <p className="mt-2 text-xs text-amber-900">
                    This slip is closed or past its deadline. New responses are
                    disabled; contact the school. Previously given consent can
                    still be withdrawn below.
                  </p>
                )}
                {(!closed || latest?.choice === "AGREED") && (
                  <>
                    <label className="mt-3 block font-semibold">
                      Responder’s name (demonstration, not a verified signature)
                      <input
                        aria-label={`Consent responder ${key}`}
                        className={`${inputClass} mt-1`}
                        maxLength={120}
                        value={names[key] ?? guardian?.fullName ?? ""}
                        onChange={(e) =>
                          setNames({ ...names, [key]: e.target.value })
                        }
                      />
                    </label>
                    {!closed && (
                      <label className="mt-3 block font-semibold">
                        Response
                        <select
                          aria-label={`Consent choice ${key}`}
                          className={`${inputClass} mt-1`}
                          value={choice}
                          onChange={(e) =>
                            setChoices({
                              ...choices,
                              [key]: e.target
                                .value as ConsentResponse["choice"],
                            })
                          }
                        >
                          {s.kind === "CONSENT" ? (
                            <>
                              <option value="">
                                Choose agree or decline — no default consent
                              </option>
                              <option value="AGREED">
                                I give consent for this specific request
                              </option>
                              <option value="DECLINED">
                                I do not give consent
                              </option>
                            </>
                          ) : (
                            <option value="ACKNOWLEDGED">
                              I have read this notice — acknowledgement only
                            </option>
                          )}
                        </select>
                      </label>
                    )}
                    <label className="mt-3 block font-semibold">
                      Note / withdrawal reason (10+ characters for withdrawal)
                      <textarea
                        aria-label={`Consent note ${key}`}
                        className={`${inputClass} mt-1`}
                        maxLength={1000}
                        value={notes[key] ?? ""}
                        onChange={(e) =>
                          setNotes({ ...notes, [key]: e.target.value })
                        }
                      />
                    </label>
                    <label className="mt-3 flex items-start gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Consent confirmed ${key}`}
                        checked={checks[key] ?? false}
                        onChange={(e) =>
                          setChecks({ ...checks, [key]: e.target.checked })
                        }
                      />
                      I have read the full wording and am recording this
                      response for this child in the demonstration.
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {!closed && (
                        <Button
                          size="sm"
                          disabled={
                            !checks[key] || !choice || latest?.choice === choice
                          }
                          onClick={() => respond(s, r.studentId)}
                        >
                          Record response for this child
                        </Button>
                      )}
                      {s.kind === "CONSENT" && latest?.choice === "AGREED" && (
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          disabled={
                            !checks[key] ||
                            (notes[key] ?? "").trim().length < 10
                          }
                          onClick={() => respond(s, r.studentId, true)}
                        >
                          Withdraw previously given consent
                        </Button>
                      )}
                    </div>
                  </>
                )}
                {reminders.map((m) => (
                  <p
                    className="mt-3 rounded-lg bg-slate-50 p-2 text-xs"
                    key={m.id}
                  >
                    Local reminder recorded {m.day} WAT (not sent): {m.note}
                  </p>
                ))}
                {history.length > 0 && (
                  <details className="mt-3 text-xs text-slate-500">
                    <summary className="cursor-pointer font-semibold">
                      Response history
                    </summary>
                    {history.map((h) => (
                      <p key={h.id} className="mt-2">
                        {h.at} · {h.signerName} · {choiceText(h.choice)} ·{" "}
                        {h.note}
                      </p>
                    ))}
                  </details>
                )}
              </div>
            );
          })}
        </Card>
      ))}
    </div>
  );
}
const blank = () => ({
  id: "",
  kind: "CONSENT" as ConsentSlip["kind"],
  title: "",
  body: "",
  deadline: consentToday(),
  audience: "CLASS" as ConsentSlip["audience"],
  className: "",
  studentIds: [] as string[],
});
export function ConsentSchoolWorkspace() {
  const { data, commitConsent, notify } = useDemo();
  const [draft, setDraft] = useState(blank),
    [staffId, setStaffId] = useState(""),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  const today = consentToday(),
    classes = [
      ...new Set(
        data.students
          .filter((s) => s.status === "ACTIVE")
          .map((s) => s.className),
      ),
    ],
    staff = data.staff.filter((s) => s.status === "ACTIVE"),
    slips = data.consentSlips ?? [];
  function save(e: FormEvent) {
    e.preventDefault();
    const result = commitConsent({
      type: "SAVE_CONSENT_DRAFT",
      ...draft,
      id: draft.id || uid("slip"),
      staffId,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    if (draft.id) setChecks({ ...checks, [draft.id]: false });
    setDraft(blank());
    notify(
      "Consent / acknowledgement draft saved",
      "success",
      "Not visible to families until you check the wording/audience and publish.",
    );
  }
  function publish(id: string) {
    const result = commitConsent({
      type: "PUBLISH_CONSENT",
      id,
      staffId,
      confirmed: checks[id] === true,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Slip published to the recipient snapshot",
      "success",
      "No email or SMS was sent; families can respond in the local Family Portal.",
    );
  }
  function close(id: string) {
    const result = commitConsent({
      type: "CLOSE_CONSENT",
      id,
      staffId,
      note: notes[id] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Slip closed",
      "success",
      "Earlier responses are retained. Families may still withdraw previously given consent.",
    );
  }
  function remind(slipId: string) {
    const result = commitConsent({
      type: "RECORD_CONSENT_REMINDER",
      id: uid("consent-reminder"),
      slipId,
      staffId,
      note: notes[slipId] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Local reminder recorded — not sent",
      "info",
      "Outstanding families see this reminder in the demonstration only.",
    );
  }
  async function download(s: ConsentSlip) {
    setBusy(true);
    setError("");
    try {
      await rosterPdf(data!, s);
    } catch {
      setError("Could not generate the response register.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-2xl font-bold text-upwa-navy">
          Consent slips & parent acknowledgements
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Publish immutable wording to all active pupils, a class or named
          children. Recipient households are frozen at publication; changed
          family links are flagged for manual follow-up. Acknowledging a notice
          never grants consent.
        </p>
        {warning}
        <label className="mt-4 block text-sm font-semibold">
          Acting school staff (simulated)
          <select
            aria-label="Consent acting staff"
            className={`${inputClass} mt-1`}
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
          >
            <option value="">Select active staff</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} {s.firstName} {s.lastName}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </Card>
      <Card>
        <h3 className="font-bold">
          {draft.id ? "Edit unpublished draft" : "Create a draft"}
        </h3>
        <form onSubmit={save} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold">
            Type
            <select
              aria-label="Consent draft type"
              className={`${inputClass} mt-1`}
              value={draft.kind}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  kind: e.target.value as ConsentSlip["kind"],
                })
              }
            >
              <option value="CONSENT">
                Specific consent (agree / decline)
              </option>
              <option value="ACKNOWLEDGEMENT">Read acknowledgement only</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Title
            <input
              aria-label="Consent draft title"
              className={`${inputClass} mt-1`}
              required
              minLength={3}
              maxLength={160}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="block text-sm font-semibold">
            Full wording families will read
            <textarea
              aria-label="Consent draft body"
              className={`${inputClass} mt-1`}
              rows={5}
              required
              minLength={20}
              maxLength={6000}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>
          <label className="block text-sm font-semibold">
            Response deadline (end of date, WAT)
            <input
              aria-label="Consent draft deadline"
              className={`${inputClass} mt-1`}
              type="date"
              required
              min={today}
              value={draft.deadline}
              onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
            />
          </label>
          <label className="block text-sm font-semibold">
            Audience
            <select
              aria-label="Consent draft audience"
              className={`${inputClass} mt-1`}
              value={draft.audience}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  audience: e.target.value as ConsentSlip["audience"],
                  studentIds: [],
                })
              }
            >
              <option value="CLASS">One class</option>
              <option value="STUDENTS">
                Named children / household siblings
              </option>
              <option value="ALL">All active pupils</option>
            </select>
          </label>
          {draft.audience === "CLASS" && (
            <label className="block text-sm font-semibold">
              Class
              <select
                aria-label="Consent draft class"
                className={`${inputClass} mt-1`}
                required
                value={draft.className}
                onChange={(e) =>
                  setDraft({ ...draft, className: e.target.value })
                }
              >
                <option value="">Select class</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}
          {draft.audience === "STUDENTS" && (
            <fieldset>
              <legend className="text-sm font-semibold">Choose children</legend>
              <div className="mt-2 max-h-56 space-y-2 overflow-auto rounded-xl border p-3">
                {data.students
                  .filter((s) => s.status === "ACTIVE")
                  .map((s) => (
                    <label key={s.id} className="flex gap-2 text-sm">
                      <input
                        aria-label={`Consent target ${s.id}`}
                        type="checkbox"
                        checked={draft.studentIds.includes(s.id)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            studentIds: e.target.checked
                              ? [...draft.studentIds, s.id]
                              : draft.studentIds.filter((id) => id !== s.id),
                          })
                        }
                      />
                      {fullName(s)} · {s.className}
                    </label>
                  ))}
              </div>
            </fieldset>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!staffId}>
              Save unpublished draft
            </Button>
            {draft.id && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraft(blank())}
              >
                Cancel editing
              </Button>
            )}
          </div>
        </form>
      </Card>
      {slips.map((s) => {
        let audience: ReturnType<typeof consentCandidates> = [];
        try {
          audience = s.status === "DRAFT" ? consentCandidates(data, s) : [];
        } catch {}
        const roster = consentRoster(data, s),
          outstanding = roster.filter((r) => r.current && !r.response),
          unavailable = roster.filter((r) => !r.current),
          filter = filters[s.id] ?? "ALL",
          visible = roster.filter((r) =>
            filter === "PENDING"
              ? r.current && !r.response
              : filter === "FOLLOWUP"
                ? !r.current || r.response?.choice === "WITHDRAWN"
                : true,
          ),
          reminders = (data.consentReminders ?? []).filter(
            (r) => r.slipId === s.id,
          );
        return (
          <Card key={s.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-upwa-navy">{s.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {s.kind === "CONSENT"
                    ? "Specific consent"
                    : "Acknowledgement only"}{" "}
                  · {s.deadline} WAT{" "}
                  {s.status === "PUBLISHED" && today > s.deadline
                    ? "· Deadline passed"
                    : ""}
                </p>
              </div>
              <Badge tone={s.status === "PUBLISHED" ? "green" : "orange"}>
                {s.status}
              </Badge>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
              {s.body}
            </p>
            {s.status === "DRAFT" ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm font-semibold">
                  Preview audience: {audience.length} active pupil(s)
                </p>
                <details className="text-xs">
                  <summary className="cursor-pointer">
                    Inspect recipient names before publishing
                  </summary>
                  <ul className="mt-2 max-h-48 overflow-auto">
                    {audience.map((p) => (
                      <li key={p.id}>
                        {fullName(p)} · {p.className} ·{" "}
                        {data.guardians.find((g) => g.id === p.guardianId)
                          ?.fullName ?? "MISSING GUARDIAN — cannot publish"}
                      </li>
                    ))}
                  </ul>
                </details>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    aria-label={`Consent publish checked ${s.id}`}
                    type="checkbox"
                    checked={checks[s.id] ?? false}
                    onChange={(e) =>
                      setChecks({ ...checks, [s.id]: e.target.checked })
                    }
                  />
                  I checked the complete wording, type, deadline and recipient
                  preview. Publishing freezes these details.
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={!staffId || !checks[s.id]}
                    onClick={() => publish(s.id)}
                  >
                    Publish slip to families
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setChecks({ ...checks, [s.id]: false });
                      setDraft({
                        id: s.id,
                        kind: s.kind,
                        title: s.title,
                        body: s.body,
                        deadline: s.deadline,
                        audience: s.audience,
                        className: s.className ?? "",
                        studentIds: s.studentIds,
                      });
                    }}
                  >
                    Edit draft
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="rounded-xl bg-slate-50 p-3 text-sm">
                  {roster.length} recipient(s) ·{" "}
                  {roster.filter((r) => !!r.response).length} responded ·{" "}
                  <strong>
                    {outstanding.length} awaiting first response
                    {today > s.deadline ? " (overdue)" : ""}
                  </strong>{" "}
                  · {unavailable.length} family link(s) unavailable. No missing
                  response implies consent.
                </p>
                <p className="text-xs">
                  Consent given (current links):{" "}
                  {
                    roster.filter(
                      (r) => r.current && r.response?.choice === "AGREED",
                    ).length
                  }{" "}
                  · Declined:{" "}
                  {
                    roster.filter((r) => r.response?.choice === "DECLINED")
                      .length
                  }{" "}
                  · Withdrawn:{" "}
                  {
                    roster.filter((r) => r.response?.choice === "WITHDRAWN")
                      .length
                  }{" "}
                  · Read acknowledged:{" "}
                  {
                    roster.filter((r) => r.response?.choice === "ACKNOWLEDGED")
                      .length
                  }
                </p>
                <label className="block text-sm font-semibold">
                  Register filter
                  <select
                    aria-label={`Consent register filter ${s.id}`}
                    className={`${inputClass} mt-1`}
                    value={filter}
                    onChange={(e) =>
                      setFilters({ ...filters, [s.id]: e.target.value })
                    }
                  >
                    <option value="ALL">All recipients</option>
                    <option value="PENDING">Awaiting first response</option>
                    <option value="FOLLOWUP">
                      Changed family link / withdrawn consent
                    </option>
                  </select>
                </label>
                <div className="max-h-80 space-y-2 overflow-auto">
                  {visible.map((r) => (
                    <div
                      key={r.studentId}
                      className="rounded-lg border p-3 text-sm"
                    >
                      <p className="font-semibold">
                        {r.studentName} · {r.className} · {r.guardianName}
                      </p>
                      <p className="mt-1">
                        {choiceText(r.response?.choice ?? "")}
                        {!r.current
                          ? " — FAMILY LINK UNAVAILABLE: contact school leadership"
                          : ""}
                      </p>
                      {r.response && (
                        <p className="mt-1 text-xs">
                          {r.response.at} · {r.response.signerName} ·{" "}
                          {r.response.note}
                        </p>
                      )}
                      <details className="mt-2 text-xs text-slate-500">
                        <summary className="cursor-pointer">
                          Retained response history
                        </summary>
                        {(data.consentResponses ?? [])
                          .filter(
                            (h) =>
                              h.slipId === s.id && h.studentId === r.studentId,
                          )
                          .map((h) => (
                            <p key={h.id} className="mt-1">
                              {h.at} · {choiceText(h.choice)} · {h.signerName} ·{" "}
                              {h.note}
                            </p>
                          ))}
                      </details>
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void download(s)}
                >
                  Download response register
                </Button>
                {s.status === "PUBLISHED" && (
                  <>
                    <label className="block text-sm font-semibold">
                      Reminder message (visible to outstanding families) /
                      closure reason
                      <textarea
                        aria-label={`Consent school note ${s.id}`}
                        className={`${inputClass} mt-1`}
                        maxLength={1000}
                        value={notes[s.id] ?? ""}
                        onChange={(e) =>
                          setNotes({ ...notes, [s.id]: e.target.value })
                        }
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          !staffId ||
                          !outstanding.length ||
                          (notes[s.id] ?? "").trim().length < 10
                        }
                        onClick={() => remind(s.id)}
                      >
                        Record local reminder — not sent
                      </Button>
                      <Button
                        size="sm"
                        variant="dangerOutline"
                        disabled={
                          !staffId || (notes[s.id] ?? "").trim().length < 10
                        }
                        onClick={() => close(s.id)}
                      >
                        Close slip
                      </Button>
                    </div>
                  </>
                )}
                {reminders.map((r) => (
                  <p key={r.id} className="text-xs text-slate-500">
                    Local reminder {r.day} WAT · {r.studentIds.length}{" "}
                    outstanding child(ren) · {r.staffName} · Not sent
                    externally.
                  </p>
                ))}
              </div>
            )}
            <details className="mt-4 text-xs text-slate-500">
              <summary className="cursor-pointer font-semibold">
                Publication / closure history
              </summary>
              {s.history.map((h, i) => (
                <p key={i} className="mt-2">
                  {h.at} · {h.by} · {h.action}: {h.note}
                </p>
              ))}
            </details>
          </Card>
        );
      })}
      {!slips.length && (
        <Card>
          No slips yet. Create a draft, inspect its audience and publish it to
          begin a family demonstration.
        </Card>
      )}
    </div>
  );
}
