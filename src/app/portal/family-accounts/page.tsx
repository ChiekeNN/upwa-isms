import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionSummary, isFamilyOnlySession } from "@/lib/auth/session";
import FamilyAccountsPanel from "./family-accounts-panel";

export const dynamic = "force-dynamic";

/**
 * Staff-only screen for issuing family invitations. A parent account can never
 * reach this page: the panel and its API both require registry.manage.
 */
export default async function FamilyAccountsPage() {
  const session = await getSessionSummary();
  if (!session.configured) redirect("/login");
  if (!session.user) redirect("/login");

  if (isFamilyOnlySession(session.roleCodes)) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-xl font-bold text-upwa-navy">This page is for school staff</h1>
        <p className="mt-3 text-sm text-slate-600">
          Family accounts are invited by the school office. Your own account already shows only your children.
        </p>
        <Link href="/portal" className="mt-4 inline-block text-sm font-semibold text-upwa-blue-700 underline">
          Back to my family portal
        </Link>
      </main>
    );
  }

  return <FamilyAccountsPanel />;
}
