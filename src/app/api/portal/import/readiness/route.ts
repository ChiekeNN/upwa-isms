import { NextRequest, NextResponse } from "next/server";
import { requirePortalAccess } from "@/lib/auth/portal-access";
import { isAdminConfigured } from "@/lib/supabase/admin";
import {
  blockedSnapshot,
  gradeReadiness,
  type ReadinessSnapshot,
} from "@/lib/import/readiness";

export const dynamic = "force-dynamic";

/**
 * "Is this database ready for the real data?"
 *
 * Read-only. Every answer comes from a count the caller is already allowed to
 * take under row-level security, so this screen can never reveal a record the
 * person could not otherwise open — only how many there are.
 *
 * The one non-obvious probe is the guardian import function. A missing function
 * is indistinguishable from an empty table over the REST API unless it is
 * actually called, so it is called with a deliberately impossible job id: the
 * function raises before touching a row, and PostgREST answers PGRST202 when the
 * function does not exist at all.
 */

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

const DIVISION_LABELS: Record<string, string> = {
  PRIMARY_EARLY_YEARS: "Primary / Early Years",
  SECONDARY: "Secondary",
};

/** Supabase answers `{ count, error }` for a head request; null means "could not count". */
async function settle(
  query: PromiseLike<{ count: number | null; error: { message: string } | null }>
): Promise<number | null> {
  const { count, error } = await query;
  return error ? null : (count ?? 0);
}

function missingFunctionMessage(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST202" || /could not find the function/i.test(error.message ?? "");
}

export async function GET(request: NextRequest) {
  const division = request.nextUrl.searchParams.get("division") || "ALL";
  const result = await requirePortalAccess(division, ["registry.manage"]);
  if (!result.ok) return result.response;

  const { access } = result;
  if (!access.divisionId) {
    return NextResponse.json({ error: "Choose one school division." }, { status: 400 });
  }

  const divisionId = access.divisionId;
  const divisionLabel = DIVISION_LABELS[division] ?? division;
  const supabase = access.supabase;

  const probe = await supabase.from("data_import_jobs").select("id").limit(1);
  if (probe.error) {
    const note = /does not exist|schema cache/i.test(probe.error.message)
      ? "The database is running, but it does not have the school's tables yet — the migrations in supabase/migrations have not been applied to this project."
      : `The database did not answer: ${probe.error.message}`;
    return NextResponse.json(gradeReadiness(blockedSnapshot(divisionLabel, note)));
  }

  const [period, functionProbe, classCount, pupilCount, staffCount, guardianCount] =
    await Promise.all([
      supabase
        .from("division_academic_calendars")
        .select("id")
        .eq("division_id", divisionId)
        .eq("is_current", true)
        .limit(1),
      supabase.rpc("upwa_import_guardians", {
        p_job_id: NIL_UUID,
        p_division_id: divisionId,
        p_records: [],
      }),
      settle(supabase.from("classes").select("*", { count: "exact", head: true }).eq("division_id", divisionId)),
      settle(supabase.from("students").select("*", { count: "exact", head: true }).eq("current_division_id", divisionId)),
      settle(supabase.from("staff_profiles").select("*", { count: "exact", head: true }).eq("division_id", divisionId)),
      settle(supabase.from("guardians").select("*", { count: "exact", head: true })),
    ]);

  const [linkCount, guardiansWithoutEmail, guardiansWithoutSignIn, pupilLinks] = await Promise.all([
    settle(supabase.from("student_guardians").select("*", { count: "exact", head: true })),
    settle(supabase.from("guardians").select("*", { count: "exact", head: true }).is("email", null)),
    settle(supabase.from("guardians").select("*", { count: "exact", head: true }).is("user_id", null)),
    supabase
      .from("students")
      .select("id, student_guardians(student_id)")
      .eq("current_division_id", divisionId)
      .limit(5000),
  ]);

  let pupilsWithoutGuardian: number | null = null;
  if (!pupilLinks.error) {
    const rows = (pupilLinks.data ?? []) as unknown as { student_guardians?: unknown[] }[];
    pupilsWithoutGuardian = rows.filter((row) => (row.student_guardians ?? []).length === 0).length;
  }

  const familyImportReady = missingFunctionMessage(functionProbe.error)
    ? false
    : functionProbe.error || functionProbe.data !== null
      ? true
      : null;

  const snapshot: ReadinessSnapshot = {
    divisionLabel,
    schemaReady: true,
    schemaNote: "",
    familyImportReady,
    hasCurrentPeriod: !period.error && (period.data ?? []).length > 0,
    classCount: classCount ?? 0,
    pupilCount: pupilCount ?? 0,
    staffCount: staffCount ?? 0,
    guardianCount: guardianCount ?? 0,
    linkCount: linkCount ?? 0,
    pupilsWithoutGuardian,
    guardiansWithoutEmail: guardiansWithoutEmail ?? 0,
    guardiansWithoutSignIn: guardiansWithoutSignIn ?? 0,
    invitationsConfigured: isAdminConfigured(),
  };

  return NextResponse.json(gradeReadiness(snapshot));
}
