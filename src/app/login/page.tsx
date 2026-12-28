"use client";

import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The single front door for parents, guardians, pupils and staff.
 *
 * One sign-in screen, and the account's role decides what appears afterwards:
 * a parent lands on their own children, staff land on the school workspace.
 * The demonstration lives at /portal/demo and is deliberately not reachable
 * from here, so a real family can never mistake sample records for their own.
 */
export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    createClient()
      .auth.getUser()
      .then(({ data }) => setSignedInEmail(data.user?.email ?? null));
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!isSupabaseConfigured()) {
        throw new Error("The school database is not configured. Contact the school administrator.");
      }
      const form = new FormData(event.currentTarget);
      const { error: signInError } = await createClient().auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (signInError) {
        if (signInError.code === "invalid_credentials") {
          throw new Error(
            "The email or password was not accepted. If you have not set a personal password, use “Set or reset your password” below."
          );
        }
        if (signInError.code === "email_not_confirmed") {
          throw new Error("Confirm your email using the invitation the school sent before signing in.");
        }
        if (signInError.status === 429) {
          throw new Error("Too many sign-in attempts. Please wait a few minutes before trying again.");
        }
        if (signInError.name === "AuthRetryableFetchError" || (signInError.status ?? 0) >= 500) {
          throw new Error("The sign-in service is temporarily unavailable. Please try again shortly.");
        }
        throw new Error("Unable to sign in. Try resetting your password or contact the school office.");
      }
      router.replace("/portal");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-upwa-canvas px-4 py-12">
      <section className="mx-auto w-full max-w-md space-y-6">
        <Link href="/" className="flex items-center justify-center gap-3">
          <Image src="/upwa-logo.png" alt="UPWA International Schools" width={160} height={170} className="h-14 w-auto object-contain" />
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-upwa-blue-700">Secure account access</p>
          <h1 className="mt-2 text-2xl font-bold text-upwa-navy">Parent &amp; staff sign in</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Parents see only their own children — results, report cards, fees and attendance. Staff see the school
            workspace allowed by their role.
          </p>

          {signedInEmail ? (
            <div className="mt-5 rounded-xl border border-upwa-green-200 bg-upwa-green-50 p-4 text-sm text-upwa-green-900">
              <p className="font-semibold">You are already signed in as {signedInEmail}.</p>
              <Link href="/portal" className="mt-2 inline-block font-semibold text-upwa-blue-800 underline">
                Continue to the portal
              </Link>
            </div>
          ) : null}

          <form onSubmit={signIn} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold">
              Email address
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </label>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-slate-300 py-3 pl-3 pr-14 text-sm"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-controls="password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-slate-600 hover:text-upwa-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              disabled={busy || !isSupabaseConfigured()}
              className="w-full rounded-xl bg-upwa-navy p-3 font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <Link href="/reset-password" className="block font-semibold text-upwa-blue-700 underline">
              Set or reset your password
            </Link>
            <p className="text-xs leading-5 text-slate-500">
              Accounts are created by the school office. If you have not received an invitation, contact the school —
              an admission number alone is never enough to open an account.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            <ShieldCheck size={14} aria-hidden="true" /> Not a real records page
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Looking for the sample portal?{" "}
            <Link href="/portal/demo" className="font-semibold text-upwa-blue-700 underline">
              Open the demonstration
            </Link>{" "}
            — fictional pupils, no sign-in, no school records.
          </p>
        </div>

        <p className="text-center text-xs text-slate-500">
          <Link href="/" className="underline">
            Back to the school website
          </Link>
        </p>
      </section>
    </main>
  );
}
