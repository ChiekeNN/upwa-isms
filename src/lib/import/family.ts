/**
 * Pure validation for the guardian and family-link CSV imports.
 *
 * Kept free of Supabase so the rules can be tested directly. The route feeds
 * these functions, shows the preview, then commits through the database RPCs.
 */

export type ImportRow = Record<string, string>;
export type CheckedRow = { line: number; values: ImportRow; errors: string[] };

/** Canonical Nigerian mobile form: 0803… and +234803… compare equal. */
export function normalisePhone(value: string): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("234") && digits.length >= 13) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `234${digits.slice(1)}`;
  return digits;
}

export function normaliseEmail(value: string): string {
  return (value ?? "").trim().toLowerCase();
}

export function parseFlag(value: string, fallback: boolean): boolean {
  const raw = (value ?? "").trim().toLowerCase();
  if (["yes", "y", "true", "1"].includes(raw)) return true;
  if (["no", "n", "false", "0"].includes(raw)) return false;
  return fallback;
}

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Guardians are adults, not pupils: an adult appears once and is linked to
 * however many children they have. A phone already on file is reused rather
 * than duplicated, so re-running an import is safe; a phone repeated *within*
 * one file is ambiguous and blocked.
 */
export function validateGuardianRows(rows: ImportRow[]): CheckedRow[] {
  const seen = new Set<string>();
  return rows.map((values, index) => {
    const errors: string[] = [];
    const fullName = (values.full_name ?? "").trim();
    const phone = (values.phone ?? "").trim();
    const email = normaliseEmail(values.email ?? "");
    const key = normalisePhone(phone);

    if (!fullName) errors.push("full_name is required.");
    else if (fullName.length > 160) errors.push("full_name must be 160 characters or fewer.");

    if (!phone) errors.push("phone is required — it is the guardian's unique key.");
    else if (key.length < 10 || key.length > 15) errors.push("phone must be a valid mobile number (for example 08031234567).");

    if (email) {
      if (email.length > 160) errors.push("email must be 160 characters or fewer.");
      else if (!validEmail(email)) errors.push("email is not a valid address.");
    }

    if (key) {
      if (seen.has(key)) errors.push("Duplicate guardian phone in this file; an adult must appear once.");
      seen.add(key);
    }

    return {
      line: index + 2,
      values: { full_name: fullName, phone, email },
      errors,
    };
  });
}

export type FamilyLinkContext = {
  /** Lower-cased admission numbers already in the selected division. */
  admissions: Set<string>;
  /** Normalised phones of guardians already committed. */
  guardianPhones: Set<string>;
  /** Normalised phones present in the guardian file of this batch, if any. */
  pendingGuardianPhones?: Set<string>;
};

/**
 * A link is the row that actually gives a parent sight of a child, so both
 * ends must already exist: the pupil in this division, and the adult on file.
 */
export function validateFamilyLinkRows(rows: ImportRow[], context: FamilyLinkContext): CheckedRow[] {
  const seen = new Set<string>();
  return rows.map((values, index) => {
    const errors: string[] = [];
    const admission = (values.admission_number ?? "").trim();
    const guardianPhone = (values.guardian_phone ?? "").trim();
    const phoneKey = normalisePhone(guardianPhone);
    const relationship = (values.relationship ?? "").trim();

    if (!admission) errors.push("admission_number is required.");
    else if (!context.admissions.has(admission.toLowerCase())) {
      errors.push("admission_number must match a pupil already imported into this division.");
    }

    if (!guardianPhone) errors.push("guardian_phone is required.");
    else if (phoneKey.length < 10 || phoneKey.length > 15) {
      errors.push("guardian_phone must be a valid mobile number.");
    } else if (!context.guardianPhones.has(phoneKey)) {
      errors.push(
        context.pendingGuardianPhones?.has(phoneKey)
          ? "Guardian is in this batch's guardian file — import the guardians first, then import the links."
          : "guardian_phone does not match any guardian on file. Import the guardian first."
      );
    }

    if (!relationship) errors.push("relationship is required (for example Mother, Father, Guardian).");
    else if (relationship.length > 40) errors.push("relationship must be 40 characters or fewer.");

    if (admission && phoneKey) {
      const pair = `${admission.toLowerCase()}|${phoneKey}`;
      if (seen.has(pair)) errors.push("This pupil and guardian are linked twice in the same file.");
      seen.add(pair);
    }

    return {
      line: index + 2,
      values: {
        admission_number: admission,
        guardian_phone: guardianPhone,
        relationship,
        is_primary_payer: parseFlag(values.is_primary_payer ?? "", false) ? "YES" : "NO",
        can_authorize_pickup: parseFlag(values.can_authorize_pickup ?? "", true) ? "YES" : "NO",
      },
      errors,
    };
  });
}
