import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePortalAccess } from "@/lib/auth/portal-access";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type ChildRow = {
  id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  current_division_id: string;
  status: string;
};

type GuardianRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  user_id: string | null;
  student_guardians: { relationship: string; students: ChildRow | null }[];
};

/**
 * Family account administration.
 *
 * GET  lists guardians the caller may see, with their linked children and whether
 *      a sign-in already exists.
 * POST invites one guardian by the email already on file, then links that auth
 *      user to the guardian row and grants the parent role.
 *
 * Invitations are deliberately school-issued: a family can never claim a child by
 * typing an admission number. Only staff holding registry.manage may invite.
 */
export async function GET(request: NextRequest) {
  const division = request.nextUrl.searchParams.get("division") || "ALL";
  const result = await requirePortalAccess(division, ["registry.manage"]);
  if (!result.ok) return result.response;

  const { data, error } = await result.access.supabase
    .from("guardians")
    .select(
      "id, full_name, email, phone, user_id, student_guardians(relationship, students(id, admission_number, first_name, last_name, current_division_id, status))"
    )
    .order("full_name", { ascending: true })
    .limit(500);

  if (error) return NextResponse.json({ error: "Family records could not be loaded." }, { status: 503 });

  const guardians = ((data ?? []) as unknown as GuardianRow[]).map((guardian) => ({
    id: guardian.id,
    fullName: guardian.full_name,
    email: guardian.email,
    phone: guardian.phone,
    linked: Boolean(guardian.user_id),
    children: (guardian.student_guardians ?? [])
      .map((link) => link.students)
      .filter((child): child is ChildRow => Boolean(child))
      .map((child) => ({
        id: child.id,
        admissionNumber: child.admission_number,
        name: `${child.first_name} ${child.last_name}`,
        status: child.status,
      })),
  }));

  return NextResponse.json({ guardians });
}

const InviteInput = z.object({
  division: z.string().min(1).default("ALL"),
  guardianId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid request body is required." }, { status: 400 });
  }
  const parsed = InviteInput.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a parent or guardian to invite." }, { status: 400 });
  }

  const access = await requirePortalAccess(parsed.data.division, ["registry.manage"]);
  if (!access.ok) return access.response;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          "Family invitations need SUPABASE_SERVICE_ROLE_KEY on the server. Add it to the deployment environment, then try again.",
      },
      { status: 503 }
    );
  }

  const { data: guardian, error: guardianError } = await access.access.supabase
    .from("guardians")
    .select("id, full_name, email, phone, user_id")
    .eq("id", parsed.data.guardianId)
    .maybeSingle();

  if (guardianError) return NextResponse.json({ error: "This guardian could not be loaded." }, { status: 503 });
  if (!guardian) return NextResponse.json({ error: "That guardian is not available to your account." }, { status: 404 });

  const email = (guardian.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.json(
      { error: "This guardian has no email address on file. Add one to the family record first — invitations go to the email the school already holds." },
      { status: 400 }
    );
  }
  if (guardian.user_id) {
    return NextResponse.json(
      { error: "This guardian already has a sign-in. Send a password reset from the sign-in page instead." },
      { status: 409 }
    );
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || request.nextUrl.origin;
  const redirectTo = `${origin}/auth/callback?next=/portal`;

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { full_name: guardian.full_name, guardian_id: guardian.id },
  });

  if (inviteError || !invited?.user) {
    const message = (inviteError?.message ?? "").toLowerCase();
    if (message.includes("already") || message.includes("registered") || message.includes("exists")) {
      return NextResponse.json(
        { error: "An account already exists for this email. Ask the family to use “Set or reset your password” on the sign-in page." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "The invitation email could not be sent. Check the mail provider settings." }, { status: 502 });
  }

  const userId = invited.user.id;

  const { error: linkError } = await admin.from("guardians").update({ user_id: userId }).eq("id", guardian.id);
  if (linkError) {
    return NextResponse.json(
      { error: "The invitation was sent but the family link could not be saved. Link this guardian manually before the parent signs in." },
      { status: 500 }
    );
  }

  const { data: role } = await admin.from("roles").select("id").eq("code", "PARENT_GUARDIAN").maybeSingle();
  if (role?.id) {
    const { data: existing } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", userId)
      .eq("role_id", role.id)
      .is("division_id", null)
      .maybeSingle();
    if (!existing) {
      await admin.from("user_roles").insert({ user_id: userId, role_id: role.id, division_id: null });
    }
  }

  return NextResponse.json({
    invited: true,
    email,
    guardianId: guardian.id,
    message: `Invitation sent to ${email}. The family signs in with that address and sets their own password.`,
  });
}
