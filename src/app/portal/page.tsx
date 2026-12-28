import Link from "next/link";
import { redirect } from "next/navigation";
import PortalWorkspace from "./portal-workspace";
import ParentPortal from "./parent-portal";
import { getSessionSummary, isFamilyOnlySession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * The real portal front door. Signed-out visitors go to the single sign-in page;
 * a family account gets the parent shell, staff get the school workspace. No
 * unauthorised visitor ever reaches the demonstration from here.
 */
export default async function PortalPage() {
  const session = await getSessionSummary();

  if (!session.configured) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-xl font-bold text-upwa-navy">The school database is not configured</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          This deployment has no Supabase project attached, so no records can be shown. An administrator must set
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>
          and
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
        </p>
        <p className="mt-4 text-sm">
          <Link href="/portal/demo" className="font-semibold text-upwa-blue-700 underline">
            Open the demonstration portal instead
          </Link>
        </p>
      </main>
    );
  }

  if (!session.user) redirect("/login");

  if (session.roleCodes.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-xl font-bold text-upwa-navy">No portal role has been assigned yet</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          You are signed in as <strong>{session.user.email}</strong>, but no role is attached to this account, so no
          school records can be shown. Ask the school office to assign your parent or staff role.
        </p>
        <p className="mt-4 text-sm">
          <Link href="/login" className="font-semibold text-upwa-blue-700 underline">
            Back to sign in
          </Link>
        </p>
      </main>
    );
  }

  if (isFamilyOnlySession(session.roleCodes)) {
    return <ParentPortal email={session.user.email} roleCodes={session.roleCodes} />;
  }

  return <PortalWorkspace />;
}
