import {
  divisionOfClass,
  type DemoData,
  type PickupAuthorisation,
  type PickupHandover,
} from "./types";
import { fullName } from "./format";
export const pickupToday = (now = new Date().toISOString()) =>
  new Date(Date.parse(now) + 3600000).toISOString().slice(0, 10);
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const normal = (name: string) =>
  name.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
const text = (value: string, min: number, max: number) =>
  typeof value === "string" &&
  value.trim().length >= min &&
  value.length <= max;
export function pickupChildren(data: DemoData, guardianId?: string) {
  return data.students.filter(
    (s) =>
      s.status === "ACTIVE" &&
      divisionOfClass(s.className) === "PRIMARY_EARLY_YEARS" &&
      (guardianId === undefined || s.guardianId === guardianId),
  );
}
export function pickupStatus(auth: PickupAuthorisation, today = pickupToday()) {
  if (auth.status !== "APPROVED") return auth.status;
  if (today < auth.validFrom) return "NOT_YET_VALID";
  if (today > auth.validTo) return "EXPIRED";
  return "ACTIVE";
}
export function availablePickupPeople(
  data: DemoData,
  studentId: string,
  today = pickupToday(),
) {
  const student = pickupChildren(data).find((s) => s.id === studentId);
  return student && data.guardians.some((g) => g.id === student.guardianId)
    ? (data.pickupAuthorisations ?? []).filter(
        (a) =>
          a.studentId === student.id &&
          a.guardianId === student.guardianId &&
          a.guardianContactChecked === true &&
          !!a.reviewedByStaffId &&
          validDate(a.validFrom) &&
          validDate(a.validTo) &&
          pickupStatus(a, today) === "ACTIVE",
      )
    : [];
}
export type PickupAction =
  | {
      type: "REQUEST_PICKUP";
      id: string;
      guardianId: string;
      studentId: string;
      collectorName: string;
      relationship: string;
      phone: string;
      photoDataUrl: string;
      photoName: string;
      validFrom: string;
      validTo: string;
      reason: string;
    }
  | {
      type: "REVIEW_PICKUP";
      id: string;
      decision: "APPROVE" | "REJECT";
      staffId: string;
      note: string;
      guardianContactChecked: boolean;
    }
  | {
      type: "REVOKE_PICKUP";
      id: string;
      guardianId?: string;
      staffId?: string;
      note: string;
    }
  | {
      type: "RECORD_HANDOVER";
      id: string;
      studentId: string;
      authorisationId?: string;
      presentedName: string;
      staffId: string;
      photoChecked: boolean;
      identityChecked: boolean;
      note: string;
    };
export type PickupResult = {
  data: DemoData;
  blocked?: boolean;
  message?: string;
};
export function applyPickup(
  data: DemoData,
  action: PickupAction,
  now = new Date().toISOString(),
): PickupResult {
  const today = pickupToday(now),
    authorisations = data.pickupAuthorisations ?? [],
    handovers = data.pickupHandovers ?? [];
  const staff = (id: string) => {
    const person = data.staff.find((s) => s.id === id && s.status === "ACTIVE");
    if (!person)
      throw new Error(
        "Choose an active school staff member for the demonstration record.",
      );
    return person;
  };
  if (action.type === "REQUEST_PICKUP") {
    if (!action.id || authorisations.some((a) => a.id === action.id))
      throw new Error("This request already exists.");
    if (
      !data.guardians.some((g) => g.id === action.guardianId) ||
      !pickupChildren(data, action.guardianId).some(
        (s) => s.id === action.studentId,
      )
    )
      throw new Error(
        "Choose an active Primary / Early Years child linked to this household.",
      );
    if (
      !text(action.collectorName, 2, 120) ||
      !text(action.relationship, 2, 80) ||
      !/^\+?[\d ()-]{7,25}$/.test(action.phone) ||
      !text(action.reason, 10, 1000)
    )
      throw new Error(
        "Enter a collector name, relationship, phone and reason (10–1,000 characters).",
      );
    if (
      !validDate(action.validFrom) ||
      !validDate(action.validTo) ||
      action.validFrom < today ||
      action.validTo < action.validFrom ||
      Date.parse(action.validTo) - Date.parse(action.validFrom) >
        30 * 86400000 ||
      Date.parse(action.validFrom) - Date.parse(today) > 90 * 86400000
    )
      throw new Error(
        "Choose today or a future start within 90 days, and an end no more than 30 days after the start (WAT).",
      );
    if (
      !text(action.photoName, 1, 255) ||
      (!/^data:image\/(jpeg|png);base64,/.test(action.photoDataUrl) &&
        !/^\/demo-portraits\/(adult-(man|woman)|(man|woman)-[234])\.jpg$/.test(
          action.photoDataUrl,
        )) ||
      action.photoDataUrl.length > 500000
    )
      throw new Error(
        "Attach a sample collector JPEG/PNG photograph up to 350 KB.",
      );
    if (
      authorisations.some(
        (a) =>
          a.studentId === action.studentId &&
          normal(a.collectorName) === normal(action.collectorName) &&
          ["APPROVED", "PENDING_REVIEW"].includes(a.status) &&
          a.validFrom <= action.validTo &&
          a.validTo >= action.validFrom,
      )
    )
      throw new Error(
        "An overlapping request or permission already exists for this collector and child.",
      );
    const request: PickupAuthorisation = {
      id: action.id,
      guardianId: action.guardianId,
      studentId: action.studentId,
      collectorName: action.collectorName.trim(),
      relationship: action.relationship.trim(),
      phone: action.phone.trim(),
      photoName: action.photoName,
      photoDataUrl: action.photoDataUrl,
      validFrom: action.validFrom,
      validTo: action.validTo,
      reason: action.reason.trim(),
      status: "PENDING_REVIEW",
      createdAt: now,
      history: [
        {
          at: now,
          by: `FAMILY:${action.guardianId}`,
          action: "REQUESTED",
          note: action.reason.trim(),
        },
      ],
    };
    return {
      data: { ...data, pickupAuthorisations: [request, ...authorisations] },
    };
  }
  if (action.type === "RECORD_HANDOVER") {
    if (!action.id || handovers.some((h) => h.id === action.id))
      throw new Error("This gate action has already been recorded.");
    const student = pickupChildren(data).find((s) => s.id === action.studentId);
    if (!student)
      throw new Error("Select an active Primary / Early Years pupil.");
    const recorder = staff(action.staffId);
    if (!text(action.presentedName, 2, 120) || action.note.length > 500)
      throw new Error(
        "Enter the presented collector name and a note no longer than 500 characters.",
      );
    const auth = availablePickupPeople(data, student.id, today).find(
      (a) => a.id === action.authorisationId,
    );
    let reason = "";
    if (
      handovers.some(
        (h) =>
          h.studentId === student.id &&
          h.day === today &&
          h.outcome === "RELEASED",
      )
    )
      reason =
        "A handover is already recorded for this pupil today. Keep the pupil with staff and contact school leadership.";
    else if (!auth)
      reason =
        "No active school-approved permission matches this child and date. Do not release; contact school leadership using verified school records.";
    else if (normal(action.presentedName) !== normal(auth.collectorName))
      reason =
        "Presented name does not match the approved collector. Do not release; contact school leadership.";
    else if (action.photoChecked !== true || action.identityChecked !== true)
      reason =
        "Photo and in-person identity checks must both be confirmed. Do not release until school staff complete verification.";
    const event: PickupHandover = {
      id: action.id,
      studentId: student.id,
      studentName: fullName(student),
      authorisationId: auth?.id,
      presentedName: action.presentedName.trim(),
      collectorName: auth?.collectorName,
      staffId: recorder.id,
      staffName: `${recorder.firstName} ${recorder.lastName}`,
      at: now,
      day: today,
      outcome: reason ? "BLOCKED" : "RELEASED",
      reason:
        reason ||
        "Active permission and both human verification checks recorded in the demonstration.",
      note: action.note.trim(),
      photoChecked: action.photoChecked === true,
      identityChecked: action.identityChecked === true,
    };
    return {
      data: { ...data, pickupHandovers: [event, ...handovers] },
      blocked: !!reason,
      message:
        reason ||
        "Demonstration handover recorded. This is not permission for a real-world release.",
    };
  }
  const auth = authorisations.find((a) => a.id === action.id);
  if (!auth) throw new Error("Pickup request not found.");
  if (action.type === "REVOKE_PICKUP") {
    if (!["PENDING_REVIEW", "APPROVED"].includes(auth.status))
      throw new Error("This request is already closed.");
    if (!text(action.note, 10, 1000))
      throw new Error(
        "Enter a withdrawal/revocation reason of 10–1,000 characters.",
      );
    let by: string;
    if (action.guardianId) {
      if (
        action.staffId ||
        action.guardianId !== auth.guardianId ||
        !pickupChildren(data, action.guardianId).some(
          (s) => s.id === auth.studentId,
        )
      )
        throw new Error(
          "This permission does not belong to the selected household.",
        );
      by = `FAMILY:${action.guardianId}`;
    } else
      by = (() => {
        const s = staff(action.staffId ?? "");
        return `${s.firstName} ${s.lastName}`;
      })();
    const revoked = {
      ...auth,
      status: "REVOKED" as const,
      history: [
        ...auth.history,
        { at: now, by, action: "REVOKED", note: action.note.trim() },
      ],
    };
    return {
      data: {
        ...data,
        pickupAuthorisations: authorisations.map((a) =>
          a.id === auth.id ? revoked : a,
        ),
      },
    };
  }
  if (
    action.type !== "REVIEW_PICKUP" ||
    !["APPROVE", "REJECT"].includes(action.decision)
  )
    throw new Error("Choose an approval or rejection decision.");
  const reviewer = staff(action.staffId);
  if (auth.status !== "PENDING_REVIEW")
    throw new Error("This request has already been reviewed or withdrawn.");
  if (!text(action.note, 10, 1000))
    throw new Error("Enter a review note of 10–1,000 characters.");
  if (
    action.decision === "APPROVE" &&
    (!pickupChildren(data, auth.guardianId).some(
      (s) => s.id === auth.studentId,
    ) ||
      !data.guardians.some((g) => g.id === auth.guardianId) ||
      !validDate(auth.validFrom) ||
      !validDate(auth.validTo) ||
      auth.validTo < today ||
      action.guardianContactChecked !== true)
  )
    throw new Error(
      "Approval requires a current family link, unexpired dates and confirmation via the school’s established guardian contact process.",
    );
  const status =
    action.decision === "APPROVE"
      ? ("APPROVED" as const)
      : ("REJECTED" as const);
  const reviewed = {
    ...auth,
    status,
    reviewedByStaffId: reviewer.id,
    guardianContactChecked: action.guardianContactChecked === true,
    reviewedBy: `${reviewer.firstName} ${reviewer.lastName}`,
    reviewedAt: now,
    reviewNote: action.note.trim(),
    history: [
      ...auth.history,
      {
        at: now,
        by: `${reviewer.firstName} ${reviewer.lastName}`,
        action: status,
        note: action.note.trim(),
      },
    ],
  };
  return {
    data: {
      ...data,
      pickupAuthorisations: authorisations.map((a) =>
        a.id === auth.id ? reviewed : a,
      ),
    },
  };
}
