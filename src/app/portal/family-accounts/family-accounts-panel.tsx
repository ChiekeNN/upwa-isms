"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MailCheck, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Division = { id: string; code: string; name: string };

type Guardian = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  linked: boolean;
  children: { id: string; admissionNumber: string; name: string; status: string }[];
};

export default function FamilyAccountsPanel() {
  const router = useRouter();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [division, setDivision] = useState("");
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    async (divisionCode: string) => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          `/api/portal/family-accounts?division=${encodeURIComponent(divisionCode || "ALL")}`,
          { cache: "no-store" }
        );
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Family records could not be loaded.");
        setGuardians(payload.guardians ?? []);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Family records could not be loaded.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetch("/api/portal/me", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/login");
          return null;
        }
        return response.json();
      })
      .then((payload) => {
        if (!payload) return;
        const list: Division[] = payload.divisions ?? [];
        setDivisions(list);
        const initial = list[0]?.code ?? "ALL";
        setDivision(initial);
        void load(initial);
      })
      .catch(() => setError("Your access could not be loaded."));
  }, [load, router]);

  async function invite(guardian: Guardian) {
    setBusyId(guardian.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/portal/family-accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ division: division || "ALL", guardianId: guardian.id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "The invitation could not be sent.");
      setNotice(payload.message ?? "Invitation sent.");
      await load(division);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The invitation could not be sent.");
    } finally {
      setBusyId("");
    }
  }

  const pending = guardians.filter((guardian) => !guardian.linked).length;
  const linked = guardians.length - pending;

  return (
    <div className="min-h-screen bg-upwa-canvas">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <Link href="/portal" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <ArrowLeft size={13} className="mr-1 inline" aria-hidden="true" /> Back to portal
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-upwa-navy">Family accounts</p>
            <p className="text-xs text-slate-500">Invite parents to sign in — school-issued only, never self-signup.</p>
          </div>
          {divisions.length > 1 ? (
            <label className="text-xs font-semibold text-slate-600">
              Division
              <select
                value={division}
                onChange={(event) => {
                  setDivision(event.target.value);
                  void load(event.target.value);
                }}
                className="ml-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              >
                {divisions.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Guardians on file</p>
            <p className="mt-1 text-xl font-bold text-upwa-navy">{guardians.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Signed in already</p>
            <p className="mt-1 text-xl font-bold text-upwa-navy">{linked}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Awaiting invitation</p>
            <p className="mt-1 text-xl font-bold text-upwa-navy">{pending}</p>
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-upwa-green-50 p-3 text-sm text-upwa-green-900">
            <MailCheck size={15} aria-hidden="true" /> {notice}
          </p>
        ) : null}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h1 className="font-bold text-upwa-navy">Parent &amp; guardian sign-in accounts</h1>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              An invitation goes to the email address already on the family record. When the parent accepts it, that
              sign-in is linked to the guardian row and the parent role is granted, so they see only their own children.
            </p>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading family records…</p>
          ) : guardians.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No guardian records are visible for this division yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Guardian</th>
                    <th className="px-5 py-3">Contact</th>
                    <th className="px-5 py-3">Children</th>
                    <th className="px-5 py-3">Sign-in</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {guardians.map((guardian) => (
                    <tr key={guardian.id} className="align-top">
                      <td className="px-5 py-3 font-semibold text-upwa-navy">{guardian.fullName}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        <p>{guardian.email ?? <span className="text-amber-700">No email on file</span>}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">{guardian.phone}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        {guardian.children.length === 0 ? (
                          <span className="text-slate-400">Not linked to a pupil</span>
                        ) : (
                          guardian.children.map((child) => (
                            <p key={child.id}>
                              {child.name} <span className="font-mono text-[11px] text-slate-400">{child.admissionNumber}</span>
                            </p>
                          ))
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-1 font-semibold ${
                            guardian.linked ? "bg-upwa-green-50 text-upwa-green-900" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {guardian.linked ? "Active account" : "Not invited"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          disabled={guardian.linked || !guardian.email || busyId === guardian.id}
                          onClick={() => void invite(guardian)}
                          className="rounded-lg bg-upwa-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                        >
                          <Send size={12} className="mr-1 inline" aria-hidden="true" />
                          {busyId === guardian.id ? "Sending…" : guardian.linked ? "Already invited" : "Send invitation"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="pb-6 text-xs leading-5 text-slate-500">
          If a family says they never received the email, ask them to check spam and then use “Set or reset your
          password” on the sign-in page. Never send a password yourself, and never open an account for someone who
          cannot confirm the email the school holds.
        </p>
      </main>
    </div>
  );
}
