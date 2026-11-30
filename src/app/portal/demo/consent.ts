import type {
  ConsentResponse,
  ConsentSlip,
  DemoData,
  ConsentReminder,
} from "./types";
import { fullName } from "./format";
import { pickupToday } from "./pickup";
export const consentToday = pickupToday;
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const text = (value: string, min: number, max: number) =>
  typeof value === "string" &&
  value.trim().length >= min &&
  value.length <= max;
export function consentCandidates(
  data: DemoData,
  input: Pick<ConsentSlip, "audience" | "className" | "studentIds">,
) {
  if (!["ALL", "CLASS", "STUDENTS"].includes(input.audience))
    throw new Error("Choose all active pupils, a class or named children.");
  const active = data.students.filter((s) => s.status === "ACTIVE");
  if (input.audience === "ALL") return active;
  if (input.audience === "CLASS")
    return active.filter((s) => s.className === input.className);
  if (
    !input.studentIds.length ||
    new Set(input.studentIds).size !== input.studentIds.length ||
    input.studentIds.some((id) => !active.some((s) => s.id === id))
  )
    throw new Error("Select distinct active children for the audience.");
  return active.filter((s) => input.studentIds.includes(s.id));
}
export function latestConsentResponse(
  data: DemoData,
  slipId: string,
  studentId: string,
) {
  return (data.consentResponses ?? []).find(
    (r) => r.slipId === slipId && r.studentId === studentId,
  );
}
export function consentRecipientCurrent(
  data: DemoData,
  r: ConsentSlip["recipients"][number],
) {
  return (
    data.guardians.some((g) => g.id === r.guardianId) &&
    data.students.some(
      (s) =>
        s.id === r.studentId &&
        s.guardianId === r.guardianId &&
        s.status === "ACTIVE",
    )
  );
}
export function familyConsentSlips(
  data: DemoData,
  guardianId: string,
  childId = "ALL",
) {
  if (!guardianId || !data.guardians.some((g) => g.id === guardianId))
    return [];
  return (data.consentSlips ?? [])
    .filter((s) => s.status !== "DRAFT")
    .flatMap((s) => {
      const recipients = s.recipients.filter(
        (r) =>
          r.guardianId === guardianId &&
          (childId === "ALL" || r.studentId === childId) &&
          consentRecipientCurrent(data, r),
      );
      return recipients.length
        ? [
            {
              ...s,
              recipients,
              studentIds: recipients.map((r) => r.studentId),
              history: [],
            },
          ]
        : [];
    });
}
export function consentRoster(data: DemoData, slip: ConsentSlip) {
  return slip.recipients.map((r) => ({
    ...r,
    current: consentRecipientCurrent(data, r),
    response: latestConsentResponse(data, slip.id, r.studentId),
  }));
}
export type ConsentAction =
  | {
      type: "SAVE_CONSENT_DRAFT";
      id: string;
      kind: ConsentSlip["kind"];
      title: string;
      body: string;
      deadline: string;
      audience: ConsentSlip["audience"];
      className?: string;
      studentIds: string[];
      staffId: string;
    }
  | { type: "PUBLISH_CONSENT"; id: string; staffId: string; confirmed: boolean }
  | { type: "CLOSE_CONSENT"; id: string; staffId: string; note: string }
  | {
      type: "RESPOND_CONSENT";
      id: string;
      slipId: string;
      studentId: string;
      guardianId: string;
      choice: ConsentResponse["choice"];
      signerName: string;
      note: string;
      confirmed: boolean;
    }
  | {
      type: "RECORD_CONSENT_REMINDER";
      id: string;
      slipId: string;
      staffId: string;
      note: string;
    };
export function applyConsent(
  data: DemoData,
  action: ConsentAction,
  now = new Date().toISOString(),
): DemoData {
  const slips = data.consentSlips ?? [],
    responses = data.consentResponses ?? [],
    reminders = data.consentReminders ?? [],
    today = consentToday(now);
  const staffName = (id: string) => {
    const s = data.staff.find((s) => s.id === id && s.status === "ACTIVE");
    if (!s)
      throw new Error(
        "Select an active school staff member for this demonstration action.",
      );
    return `${s.firstName} ${s.lastName} (${s.id})`;
  };
  const validDeadline = (deadline: string) =>
    validDate(deadline) &&
    deadline >= today &&
    Date.parse(deadline) - Date.parse(today) <= 365 * 86400000;
  if (action.type === "SAVE_CONSENT_DRAFT") {
    const by = staffName(action.staffId),
      existing = slips.find((s) => s.id === action.id);
    if (!action.id || (existing && existing.status !== "DRAFT"))
      throw new Error(
        "Published/closed wording cannot be edited. Create a new slip and close the old one if needed.",
      );
    if (
      !["CONSENT", "ACKNOWLEDGEMENT"].includes(action.kind) ||
      !text(action.title, 3, 160) ||
      !text(action.body, 20, 6000) ||
      !validDeadline(action.deadline)
    )
      throw new Error(
        "Enter a type, title (3–160), full wording (20–6,000 characters) and a valid WAT deadline within the next year.",
      );
    const selected = consentCandidates(data, action);
    if (!selected.length)
      throw new Error("The audience must include at least one active pupil.");
    const slip: ConsentSlip = {
      id: action.id,
      kind: action.kind,
      title: action.title.trim(),
      body: action.body.trim(),
      deadline: action.deadline,
      audience: action.audience,
      className: action.audience === "CLASS" ? action.className : undefined,
      studentIds: action.audience === "STUDENTS" ? [...action.studentIds] : [],
      status: "DRAFT",
      createdAt: existing?.createdAt ?? now,
      createdBy: existing?.createdBy ?? by,
      recipients: [],
      history: [
        ...(existing?.history ?? []),
        {
          at: now,
          by,
          action: existing ? "DRAFT_UPDATED" : "DRAFT_CREATED",
          note: "Draft only; no family permission or acknowledgement recorded.",
        },
      ],
    };
    return {
      ...data,
      consentSlips: existing
        ? slips.map((s) => (s.id === slip.id ? slip : s))
        : [slip, ...slips],
    };
  }
  const slip = slips.find(
    (s) =>
      s.id ===
      (action.type === "RESPOND_CONSENT" ||
      action.type === "RECORD_CONSENT_REMINDER"
        ? action.slipId
        : action.id),
  );
  if (!slip) throw new Error("Consent slip not found.");
  if (action.type === "PUBLISH_CONSENT") {
    const by = staffName(action.staffId);
    if (
      slip.status !== "DRAFT" ||
      action.confirmed !== true ||
      !validDeadline(slip.deadline)
    )
      throw new Error(
        "Only a current draft with a checked wording/audience preview and valid deadline can be published.",
      );
    const children = consentCandidates(data, slip);
    if (
      !children.length ||
      children.some((s) => !data.guardians.some((g) => g.id === s.guardianId))
    )
      throw new Error(
        "Every published recipient must be an active pupil with an existing linked guardian.",
      );
    const published: ConsentSlip = {
      ...slip,
      status: "PUBLISHED",
      publishedAt: now,
      recipients: children.map((s) => ({
        studentId: s.id,
        studentName: fullName(s),
        className: s.className,
        guardianId: s.guardianId,
        guardianName: data.guardians.find((g) => g.id === s.guardianId)!
          .fullName,
      })),
      history: [
        ...slip.history,
        {
          at: now,
          by,
          action: "PUBLISHED",
          note: `Recipient snapshot: ${children.length} child(ren). Wording is now immutable.`,
        },
      ],
    };
    return {
      ...data,
      consentSlips: slips.map((s) => (s.id === slip.id ? published : s)),
    };
  }
  if (action.type === "CLOSE_CONSENT") {
    const by = staffName(action.staffId);
    if (slip.status !== "PUBLISHED" || !text(action.note, 10, 1000))
      throw new Error(
        "Only a published slip can be closed; enter a reason of 10–1,000 characters.",
      );
    return {
      ...data,
      consentSlips: slips.map((s) =>
        s.id === slip.id
          ? {
              ...s,
              status: "CLOSED",
              history: [
                ...s.history,
                { at: now, by, action: "CLOSED", note: action.note.trim() },
              ],
            }
          : s,
      ),
    };
  }
  if (action.type === "RECORD_CONSENT_REMINDER") {
    const by = staffName(action.staffId);
    if (
      !action.id ||
      reminders.some((r) => r.id === action.id) ||
      slip.status !== "PUBLISHED" ||
      !text(action.note, 10, 1000)
    )
      throw new Error(
        "Choose a published slip and enter a reminder note (10–1,000 characters).",
      );
    if (reminders.some((r) => r.slipId === slip.id && r.day === today))
      throw new Error(
        "A local reminder has already been recorded for this slip today (WAT).",
      );
    const outstanding = consentRoster(data, slip).filter(
      (r) => r.current && !r.response,
    );
    if (!outstanding.length)
      throw new Error(
        "No currently linked recipients are awaiting their first response.",
      );
    const reminder: ConsentReminder = {
      id: action.id,
      slipId: slip.id,
      at: now,
      day: today,
      staffName: by,
      studentIds: outstanding.map((r) => r.studentId),
      note: action.note.trim(),
    };
    return { ...data, consentReminders: [reminder, ...reminders] };
  }
  if (action.type !== "RESPOND_CONSENT")
    throw new Error("Unknown consent action.");
  const recipient = slip.recipients.find(
    (r) =>
      r.studentId === action.studentId && r.guardianId === action.guardianId,
  );
  if (
    slip.status === "DRAFT" ||
    !recipient ||
    !consentRecipientCurrent(data, recipient)
  )
    throw new Error(
      "This published slip is not addressed to this currently linked household and child.",
    );
  if (
    !action.id ||
    responses.some((r) => r.id === action.id) ||
    !text(action.signerName, 2, 120) ||
    action.note.length > 1000 ||
    action.confirmed !== true
  )
    throw new Error(
      "Enter a responder name, confirm you have read the wording, and keep the note within 1,000 characters.",
    );
  const latest = latestConsentResponse(data, slip.id, action.studentId);
  if (action.choice === "WITHDRAWN") {
    if (
      slip.kind !== "CONSENT" ||
      latest?.choice !== "AGREED" ||
      !text(action.note, 10, 1000)
    )
      throw new Error(
        "Only previously agreed consent can be withdrawn; enter a reason of 10–1,000 characters.",
      );
  } else {
    if (slip.status !== "PUBLISHED" || today > slip.deadline)
      throw new Error(
        "This slip is closed or its WAT deadline has passed. Contact the school; no response was recorded.",
      );
    if (
      (slip.kind === "CONSENT" &&
        !["AGREED", "DECLINED"].includes(action.choice)) ||
      (slip.kind === "ACKNOWLEDGEMENT" && action.choice !== "ACKNOWLEDGED")
    )
      throw new Error(
        "Acknowledgement means read, not consent. Choose a response appropriate to the slip type.",
      );
    if (latest?.choice === action.choice)
      throw new Error(
        "That response is already recorded. Previous responses remain in history.",
      );
  }
  const response: ConsentResponse = {
    id: action.id,
    slipId: slip.id,
    studentId: action.studentId,
    guardianId: action.guardianId,
    choice: action.choice,
    signerName: action.signerName.trim(),
    note: action.note.trim(),
    at: now,
  };
  return { ...data, consentResponses: [response, ...responses] };
}
