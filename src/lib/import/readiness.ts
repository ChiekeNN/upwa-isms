/**
 * Readiness for the real data load.
 *
 * The school is about to replace the demonstration records with roughly a
 * thousand pupils and a hundred and fifty staff. Most of the ways that goes
 * wrong are not file errors — they are preconditions: no current academic
 * period, no classes to place pupils in, parents with no email to invite, a
 * database that has not had the latest migration applied.
 *
 * This module is deliberately pure. It takes a snapshot of what the database
 * currently looks like and grades it, so the wording can be tested without a
 * database and the portal screen stays a thin renderer.
 */

export type ReadinessStatus = "ready" | "attention" | "blocked";

export type ReadinessCheck = {
  id: string;
  title: string;
  status: ReadinessStatus;
  detail: string;
  fix: string;
};

export type ReadinessSnapshot = {
  divisionLabel: string;
  /** False when the database did not answer, or answered without the import tables. */
  schemaReady: boolean;
  /** The database's own words when it did not answer. */
  schemaNote: string;
  /** null when the probe was inconclusive. */
  familyImportReady: boolean | null;
  hasCurrentPeriod: boolean;
  classCount: number;
  pupilCount: number;
  staffCount: number;
  guardianCount: number;
  linkCount: number;
  /** null when the count could not be taken. */
  pupilsWithoutGuardian: number | null;
  guardiansWithoutEmail: number;
  guardiansWithoutSignIn: number;
  invitationsConfigured: boolean;
};

export type ReadinessReport = {
  checks: ReadinessCheck[];
  headline: string;
  ready: boolean;
};

export function blockedSnapshot(divisionLabel: string, note: string): ReadinessSnapshot {
  return {
    divisionLabel,
    schemaReady: false,
    schemaNote: note,
    familyImportReady: null,
    hasCurrentPeriod: false,
    classCount: 0,
    pupilCount: 0,
    staffCount: 0,
    guardianCount: 0,
    linkCount: 0,
    pupilsWithoutGuardian: null,
    guardiansWithoutEmail: 0,
    guardiansWithoutSignIn: 0,
    invitationsConfigured: false,
  };
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

export function gradeReadiness(snapshot: ReadinessSnapshot): ReadinessReport {
  const division = snapshot.divisionLabel || "this division";

  // Nothing below can be believed until the database answers, so stop here with
  // a single blocking check rather than reporting a wall of false zeroes.
  if (!snapshot.schemaReady) {
    return {
      checks: [
        {
          id: "database",
          title: "Database",
          status: "blocked",
          detail:
            snapshot.schemaNote ||
            "The database did not answer, so the school's records cannot be read.",
          fix:
            "Confirm the Supabase project is running (a paused project answers nothing), and that the migrations in supabase/migrations have been applied to it. The deployment's NEXT_PUBLIC_SUPABASE_URL must point at that same project.",
        },
      ],
      headline: "The school database is not answering — nothing can be imported yet.",
      ready: false,
    };
  }

  const checks: ReadinessCheck[] = [];

  checks.push({
    id: "database",
    title: "Database",
    status: "ready",
    detail: `The database answered and holds the import tables for ${division}.`,
    fix: "",
  });

  if (snapshot.familyImportReady === false) {
    checks.push({
      id: "family-import",
      title: "Guardian and family-link import",
      status: "blocked",
      detail:
        "The database answered, but the guardian and family-link import functions are missing. Only pupils and staff can be loaded.",
      fix:
        "Apply supabase/migrations/20261228120000_family_import.sql, then reload this panel. Without it a parent cannot be linked to a child at all.",
    });
  } else if (snapshot.familyImportReady === null) {
    checks.push({
      id: "family-import",
      title: "Guardian and family-link import",
      status: "attention",
      detail: "Whether the guardian import functions exist on this database could not be confirmed.",
      fix: "Run the guardian import with a two-row file before the real upload; the preview will say plainly if the function is missing.",
    });
  } else {
    checks.push({
      id: "family-import",
      title: "Guardian and family-link import",
      status: "ready",
      detail: "Guardians and family links can be loaded and re-run safely.",
      fix: "",
    });
  }

  checks.push(
    snapshot.hasCurrentPeriod
      ? {
          id: "academic-period",
          title: "Current academic period",
          status: "ready",
          detail: `${division} has a current session and term, so pupils can be placed into it.`,
          fix: "",
        }
      : {
          id: "academic-period",
          title: "Current academic period",
          status: "blocked",
          detail: `${division} has no current session and term. Pupil import refuses to place a pupil without one.`,
          fix: "In Academics → Setup, mark exactly one session and term as current for this division.",
        },
  );

  checks.push(
    snapshot.classCount > 0
      ? {
          id: "classes",
          title: "Classes",
          status: "ready",
          detail: `${plural(snapshot.classCount, "class", "classes")} on file for ${division}.`,
          fix: "",
        }
      : {
          id: "classes",
          title: "Classes",
          status: "blocked",
          detail: `${division} has no classes, and every pupil in a file must be placed in a class that already exists.`,
          fix: "Create the classes first (for example JSS 1, JSS 2, Primary 5) — the class_name column in the pupil file must match one of them exactly.",
        },
  );

  checks.push(
    snapshot.pupilCount > 0
      ? {
          id: "pupils",
          title: "Pupils",
          status: "ready",
          detail: `${plural(snapshot.pupilCount, "pupil", "pupils")} on file for ${division}.`,
          fix: "",
        }
      : {
          id: "pupils",
          title: "Pupils",
          status: "attention",
          detail: `No pupils are on file for ${division} yet.`,
          fix: "Import the pupil file: admission_number, first_name, last_name, class_name.",
        },
  );

  checks.push(
    snapshot.staffCount > 0
      ? {
          id: "staff",
          title: "Staff",
          status: "ready",
          detail: `${plural(snapshot.staffCount, "staff member", "staff members")} on file for ${division}.`,
          fix: "",
        }
      : {
          id: "staff",
          title: "Staff",
          status: "attention",
          detail: `No staff are on file for ${division} yet.`,
          fix: "Import the staff file: staff_number, full_name.",
        },
  );

  if (snapshot.pupilCount > 0 && snapshot.linkCount === 0) {
    checks.push({
      id: "family-links",
      title: "Family links",
      status: "attention",
      detail: `${plural(snapshot.pupilCount, "pupil has", "pupils have")} no parent or guardian linked yet. A parent who is not linked cannot see their child, however many invitations are sent.`,
      fix: "Import the guardians file, then the family links file, before inviting anyone.",
    });
  } else if (snapshot.pupilsWithoutGuardian !== null && snapshot.pupilsWithoutGuardian > 0) {
    checks.push({
      id: "family-links",
      title: "Family links",
      status: "attention",
      detail: `${plural(snapshot.pupilsWithoutGuardian, "pupil has", "pupils have")} no parent or guardian linked.`,
      fix: "Add those admission numbers to the family links file so their families can sign in.",
    });
  } else if (snapshot.linkCount > 0) {
    checks.push({
      id: "family-links",
      title: "Family links",
      status: "ready",
      detail: `${plural(snapshot.linkCount, "parent-to-child link", "parent-to-child links")} on file.`,
      fix: "",
    });
  }

  if (snapshot.guardiansWithoutEmail > 0) {
    checks.push({
      id: "guardian-email",
      title: "Email addresses for parents",
      status: "attention",
      detail: `${plural(snapshot.guardiansWithoutEmail, "guardian has", "guardians have")} no email address on file. Invitations go to the email the school already holds, so those parents cannot be invited or sign in.`,
      fix: "Collect and add those email addresses to the family records before inviting, or accept that those families will only be reachable on WhatsApp until they are added.",
    });
  } else if (snapshot.guardianCount > 0) {
    checks.push({
      id: "guardian-email",
      title: "Email addresses for parents",
      status: "ready",
      detail: `All ${plural(snapshot.guardianCount, "guardian", "guardians")} on file have an email address, so every one of them can be invited.`,
      fix: "",
    });
  }

  checks.push(
    snapshot.invitationsConfigured
      ? {
          id: "invitations",
          title: "Invitations",
          status: "ready",
          detail: "The server holds the key it needs to send parent invitations.",
          fix: "",
        }
      : {
          id: "invitations",
          title: "Invitations",
          status: "blocked",
          detail: "SUPABASE_SERVICE_ROLE_KEY is not set on the server, so no parent invitation can be sent.",
          fix: "Add SUPABASE_SERVICE_ROLE_KEY to the deployment environment and redeploy.",
        },
  );

  if (snapshot.guardianCount > 0) {
    checks.push(
      snapshot.guardiansWithoutSignIn === snapshot.guardianCount
        ? {
            id: "sign-in",
            title: "Parent sign-in",
            status: "attention",
            detail: `None of the ${plural(snapshot.guardianCount, "guardian", "guardians")} has been invited yet.`,
            fix: "After the links are imported, invite parents from Portal → Family accounts.",
          }
        : {
            id: "sign-in",
            title: "Parent sign-in",
            status: "ready",
            detail: `${plural(snapshot.guardianCount - snapshot.guardiansWithoutSignIn, "guardian has", "guardians have")} a sign-in; ${snapshot.guardiansWithoutSignIn} still to invite.`,
            fix: "",
          },
    );
  }

  const blocked = checks.filter((check) => check.status === "blocked").length;
  const attention = checks.filter((check) => check.status === "attention").length;

  const headline =
    blocked > 0
      ? `${plural(blocked, "thing must", "things must")} be fixed before the real data goes in.`
      : attention > 0
        ? `Ready to import, with ${plural(attention, "thing", "things")} worth fixing first.`
        : "Everything the real upload depends on is in place.";

  return { checks, headline, ready: blocked === 0 };
}
