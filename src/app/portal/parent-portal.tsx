"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Download, FileText, GraduationCap, LogOut, RefreshCw, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  downloadInvoicePdf,
  downloadReportCardPdf,
  downloadStatementPdf,
  type InvoiceSummary,
  type ReportCardPayload,
} from "@/lib/pdf/documents";

type Child = {
  id: string;
  admission_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  current_division_id: string;
};

type Division = { id: string; code: string; name: string };
type Session = { id: string; name: string };
type Term = { id: string; name: string; session_id: string };

type IssuedReport = {
  id: string;
  document_reference: string;
  version: number;
  status: string;
  issued_at: string;
  session_id: string;
  term_id: string;
};

type Invoice = {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number;
  status: string;
  due_date: string | null;
  session_id: string;
  term_id: string;
};

type AttendanceRecord = {
  id: string;
  student_id: string;
  attendance_date: string;
  status: string;
  notes: string | null;
};

type Bundle = {
  sessions: Session[];
  terms: Term[];
  reports: IssuedReport[];
  invoices: Invoice[];
};

const STATUS_TONE: Record<string, string> = {
  PRESENT: "bg-upwa-green-50 text-upwa-green-900",
  ABSENT: "bg-rose-50 text-rose-800",
  LATE: "bg-amber-50 text-amber-900",
  EXCUSED: "bg-slate-100 text-slate-700",
};

function money(value: number | string) {
  return `NGN ${Number(value ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pupilName(child: Child) {
  return [child.first_name, child.middle_name, child.last_name].filter(Boolean).join(" ");
}

export default function ParentPortal({
  email,
  roleCodes,
}: {
  email: string | null;
  roleCodes: string[];
}) {
  const router = useRouter();
  const [children, setChildren] = useState<Child[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [bundle, setBundle] = useState<Bundle>({ sessions: [], terms: [], reports: [], invoices: [] });
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadChildren = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meResponse, resultsResponse] = await Promise.all([
        fetch("/api/portal/me", { cache: "no-store" }),
        fetch("/api/portal/results?division=ALL", { cache: "no-store" }),
      ]);
      if (meResponse.status === 401 || resultsResponse.status === 401) {
        router.replace("/login");
        return;
      }
      const me = await meResponse.json();
      const results = await resultsResponse.json();
      if (!resultsResponse.ok) throw new Error(results.error ?? "Your children could not be loaded.");
      const list: Child[] = results.students ?? [];
      setChildren(list);
      setDivisions(me.divisions ?? []);
      if (list.length > 0) setSelectedId((current) => current || list[0].id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your children could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setDetailLoading(true);
    setError("");
    Promise.all([
      fetch(`/api/portal/results?division=ALL&studentId=${encodeURIComponent(selectedId)}`, { cache: "no-store" }),
      fetch("/api/portal/attendance?division=ALL", { cache: "no-store" }),
    ])
      .then(async ([resultsResponse, attendanceResponse]) => {
        const results = await resultsResponse.json();
        if (!resultsResponse.ok) throw new Error(results.error ?? "This record could not be loaded.");
        const attendancePayload = attendanceResponse.ok ? await attendanceResponse.json() : { records: [] };
        if (cancelled) return;
        setBundle({
          sessions: results.sessions ?? [],
          terms: results.terms ?? [],
          reports: (results.issuedReports ?? []).filter((report: IssuedReport) => report.status === "VALID"),
          invoices: results.invoices ?? [],
        });
        setAttendance(
          ((attendancePayload.records ?? []) as AttendanceRecord[]).filter(
            (record) => record.student_id === selectedId
          )
        );
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "This record could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const selected = useMemo(
    () => children.find((child) => child.id === selectedId) ?? null,
    [children, selectedId]
  );

  const divisionName = useMemo(() => {
    if (!selected) return "";
    return divisions.find((division) => division.id === selected.current_division_id)?.name ?? "";
  }, [divisions, selected]);

  const sessionName = useCallback(
    (id: string) => bundle.sessions.find((session) => session.id === id)?.name ?? "Session",
    [bundle.sessions]
  );
  const termName = useCallback(
    (id: string) => bundle.terms.find((term) => term.id === id)?.name ?? "Term",
    [bundle.terms]
  );

  const attendanceSummary = useMemo(() => {
    const counts: Record<string, number> = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    attendance.forEach((record) => {
      counts[record.status] = (counts[record.status] ?? 0) + 1;
    });
    return counts;
  }, [attendance]);

  const outstanding = useMemo(
    () =>
      bundle.invoices.reduce(
        (sum, invoice) => sum + Math.max(Number(invoice.total_amount) - Number(invoice.amount_paid), 0),
        0
      ),
    [bundle.invoices]
  );

  async function downloadReport(report: IssuedReport) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/portal/results/report/${encodeURIComponent(report.document_reference)}?division=ALL`,
        { cache: "no-store" }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "The report card could not be downloaded.");
      await downloadReportCardPdf(payload as ReportCardPayload);
      setNotice(`Report card ${report.document_reference} downloaded.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The report card could not be downloaded.");
    }
  }

  async function downloadInvoice(invoice: Invoice) {
    if (!selected) return;
    setError("");
    try {
      await downloadInvoicePdf({
        child: selected,
        invoice: invoice as InvoiceSummary,
        sessionName: sessionName(invoice.session_id),
        termName: termName(invoice.term_id),
      });
      setNotice(`Invoice ${invoice.invoice_number} downloaded.`);
    } catch {
      setError("The invoice PDF could not be created on this device.");
    }
  }

  async function downloadStatement() {
    if (!selected) return;
    setError("");
    try {
      await downloadStatementPdf({
        child: selected,
        invoices: bundle.invoices as InvoiceSummary[],
        termLabelFor: (invoice) =>
          `${sessionName((invoice as unknown as Invoice).session_id)} · ${termName((invoice as unknown as Invoice).term_id)}`,
      });
      setNotice("Statement of account downloaded.");
    } catch {
      setError("The statement PDF could not be created on this device.");
    }
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-upwa-canvas">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <Image src="/upwa-logo.png" alt="UPWA International Schools" width={160} height={170} className="h-10 w-auto object-contain" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-upwa-navy">Family portal</p>
            <p className="truncate text-xs text-slate-500">{email ?? "Signed in"}</p>
          </div>
          <span className="rounded-full bg-upwa-blue-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-upwa-blue-800">
            {roleCodes.includes("STUDENT") && !roleCodes.includes("PARENT_GUARDIAN") ? "Pupil" : "Parent / guardian"}
          </span>
          <button
            onClick={() => void loadChildren()}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={13} className="mr-1 inline" aria-hidden="true" /> Refresh
          </button>
          <button
            onClick={() => void signOut()}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut size={13} className="mr-1 inline" aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <section>
          <h1 className="text-xl font-bold text-upwa-navy">My children</h1>
          <p className="mt-1 text-sm text-slate-600">
            Only pupils linked to your account appear here. Report cards, invoices and attendance come from the
            school&apos;s own records.
          </p>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading your family records…</p>
          ) : children.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <p className="font-semibold">No child is linked to this account yet.</p>
              <p className="mt-1">
                The school office must link your children to this sign-in before any record can be shown. Contact the
                school with the admission number and the email address you registered with.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((child) => {
                const active = child.id === selectedId;
                return (
                  <button
                    key={child.id}
                    onClick={() => setSelectedId(child.id)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active ? "border-upwa-blue-700 bg-upwa-blue-50/60 shadow-sm" : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-sm font-bold text-upwa-navy">{pupilName(child)}</p>
                    <p className="mt-1 font-mono text-xs text-slate-500">{child.admission_number}</p>
                    <p className="mt-2 text-xs text-slate-600">
                      {divisions.find((division) => division.id === child.current_division_id)?.name ?? "Division on file"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {error ? (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-4 rounded-xl bg-upwa-green-50 p-3 text-sm text-upwa-green-900">
              {notice}
            </p>
          ) : null}
        </section>

        {selected ? (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                <div>
                  <h2 className="flex items-center gap-2 font-bold text-upwa-navy">
                    <GraduationCap size={17} aria-hidden="true" /> Report cards
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {pupilName(selected)} · {divisionName || "Division on file"}
                  </p>
                </div>
                <p className="text-xs text-slate-500">Only reports the school has approved and issued appear here.</p>
              </div>
              <div className="p-5">
                {detailLoading ? (
                  <p className="text-sm text-slate-500">Loading report cards…</p>
                ) : bundle.reports.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No report card has been issued for this child yet. Published results appear here once the school
                    approves the term&apos;s results.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {bundle.reports.map((report) => (
                      <li key={report.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-upwa-navy">
                            {sessionName(report.session_id)} · {termName(report.term_id)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Version {report.version} · issued {new Date(report.issued_at).toLocaleDateString("en-NG")} ·{" "}
                            <span className="font-mono">{report.document_reference}</span>
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => void downloadReport(report)}
                            className="rounded-lg bg-upwa-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-upwa-blue-800"
                          >
                            <Download size={13} className="mr-1 inline" aria-hidden="true" /> Download PDF
                          </button>
                          <Link
                            href={`/portal/results/report/${encodeURIComponent(report.document_reference)}?division=ALL`}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <FileText size={13} className="mr-1 inline" aria-hidden="true" /> View
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                <div>
                  <h2 className="flex items-center gap-2 font-bold text-upwa-navy">
                    <Wallet size={17} aria-hidden="true" /> Fees &amp; payments
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">Confirmed payments only. Pending claims are excluded.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Outstanding</p>
                    <p className="text-sm font-bold text-upwa-navy">{money(outstanding)}</p>
                  </div>
                  <button
                    onClick={() => void downloadStatement()}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download size={13} className="mr-1 inline" aria-hidden="true" /> Statement PDF
                  </button>
                </div>
              </div>
              <div className="p-5">
                {bundle.invoices.length === 0 ? (
                  <p className="text-sm text-slate-500">No invoice is recorded for this child yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {bundle.invoices.map((invoice) => {
                      const balance = Math.max(Number(invoice.total_amount) - Number(invoice.amount_paid), 0);
                      return (
                        <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-upwa-navy">
                              {sessionName(invoice.session_id)} · {termName(invoice.term_id)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              <span className="font-mono">{invoice.invoice_number}</span> ·{" "}
                              {invoice.due_date ? `due ${invoice.due_date}` : "no due date"} ·{" "}
                              {invoice.status.replace(/_/g, " ").toLowerCase()}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right text-xs">
                              <p className="text-slate-500">{money(invoice.amount_paid)} paid</p>
                              <p className="font-semibold text-upwa-navy">{money(balance)} due</p>
                            </div>
                            <button
                              onClick={() => void downloadInvoice(invoice)}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download size={13} className="mr-1 inline" aria-hidden="true" /> Invoice
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                <div>
                  <h2 className="flex items-center gap-2 font-bold text-upwa-navy">
                    <CalendarDays size={17} aria-hidden="true" /> Attendance
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">The last {Math.min(attendance.length, 20)} marked days.</p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-upwa-green-50 px-2.5 py-1 text-upwa-green-900">
                    {attendanceSummary.PRESENT ?? 0} present
                  </span>
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-900">{attendanceSummary.LATE ?? 0} late</span>
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-800">{attendanceSummary.ABSENT ?? 0} absent</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                    {attendanceSummary.EXCUSED ?? 0} excused
                  </span>
                </div>
              </div>
              <div className="p-5">
                {detailLoading ? (
                  <p className="text-sm text-slate-500">Loading attendance…</p>
                ) : attendance.length === 0 ? (
                  <p className="text-sm text-slate-500">No attendance has been recorded for this child yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {attendance.slice(0, 20).map((record) => (
                      <li key={record.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="text-slate-700">{record.attendance_date}</span>
                        <span className="flex items-center gap-3">
                          {record.notes ? <span className="hidden text-xs text-slate-500 sm:inline">{record.notes}</span> : null}
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              STATUS_TONE[record.status] ?? "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {record.status.toLowerCase()}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <p className="pb-6 text-xs leading-5 text-slate-500">
              Something looks wrong? Contact the school office rather than relying on this screen for a dispute — the
              school&apos;s signed records remain the authority. Read-only view; no record on this page can be edited
              by a family account.
            </p>
          </>
        ) : null}
      </main>
    </div>
  );
}
