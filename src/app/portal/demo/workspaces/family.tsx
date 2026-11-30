"use client";
import { FormEvent, useState } from "react";
import {
  CalendarDays,
  CreditCard,
  GraduationCap,
  HeartHandshake,
  Inbox,
} from "lucide-react";
import { useDemo } from "../store";
import { FamilyConsentPanel } from "./consent";
import { FamilyPickupPanel } from "./pickup";
import { FamilyTransferAllocation } from "./family-transfer-allocation";
import {
  Avatar,
  Badge,
  Button,
  Card,
  DetailRow,
  Modal,
  StatCard,
  StatusBadge,
  TabBar,
  inputClass,
} from "../ui";
import {
  attendanceSummary,
  formatDate,
  fullName,
  invoiceTotal,
  naira,
  termLabel,
  uid,
} from "../format";
import { profilePhoto } from "../photos";
import {
  familyChildren,
  familyEventVisible,
  familyInvoices,
  invoiceOutstanding,
  parentNoticeVisible,
  validateFamilyTransfer,
} from "../family";
import { downloadFamilyPdf, readFamilyEvidence } from "../family-downloads";
import type {
  FamilyReport,
  FamilyRequest,
  Guardian,
  Invoice,
  Payment,
} from "../types";

type Tab =
  | "dashboard"
  | "children"
  | "fees"
  | "results"
  | "notices"
  | "requests"
  | "pickup"
  | "consent";
const TABS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "children", label: "My children" },
  { key: "fees", label: "Fees & payments" },
  { key: "results", label: "Results & attendance" },
  { key: "notices", label: "Notices & calendar" },
  { key: "requests", label: "Requests & messages" },
  { key: "pickup", label: "Pickup permissions" },
  { key: "consent", label: "Consent & acknowledgements" },
];
const categories: FamilyRequest["category"][] = [
  "Fees",
  "Academics",
  "Welfare",
  "Administration",
  "Absence",
  "Record correction",
];
const amountText = (v: number) =>
  `NGN ${v.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function FamilyWorkspace() {
  const { data } = useDemo();
  const [guardianId, setGuardianId] = useState(""),
    [mode, setMode] = useState<"parent" | "sponsor">("parent");
  if (!data) return null;
  const families = [...data.guardians].sort(
    (a, b) =>
      familyChildren(data, b.id).length - familyChildren(data, a.id).length,
  );
  const guardian =
    data.guardians.find((g) => g.id === guardianId) ?? families[0];
  return (
    <div className="space-y-5">
      <Card className="border-upwa-blue-200 bg-upwa-blue-50/50">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-upwa-blue-700">
              Super admin · preview as family
            </p>
            <h2 className="mt-2 text-2xl font-bold text-upwa-navy">
              Your family, connected to school
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              One household, all linked children. This is a presentation preview
              using the same browser-local records as the school workspace—not a
              production family login.
            </p>
          </div>
          <HeartHandshake
            className="h-10 w-10 text-upwa-blue-600"
            aria-hidden="true"
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Preview household
            <select
              className={`${inputClass} mt-1`}
              value={guardian?.id ?? ""}
              onChange={(e) => setGuardianId(e.target.value)}
            >
              {families.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} {g.fullName} · {familyChildren(data, g.id).length}{" "}
                  child(ren)
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            Preview access
            <select
              className={`${inputClass} mt-1`}
              value={mode}
              onChange={(e) => setMode(e.target.value as "parent" | "sponsor")}
            >
              <option value="parent">Parent / guardian</option>
              <option value="sponsor">Financial sponsor · finance only</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          The household/access selectors are demonstration tools for the super
          admin. They are not authentication or production permission controls.
          Do not enter confidential information.
        </p>
      </Card>
      {guardian ? (
        <FamilyHousehold
          key={`${guardian.id}:${mode}`}
          guardian={guardian}
          sponsor={mode === "sponsor"}
        />
      ) : (
        <Card>
          No family records yet. Add a parent or guardian under People.
        </Card>
      )}
    </div>
  );
}

function FamilyHousehold({
  guardian,
  sponsor,
}: {
  guardian: Guardian;
  sponsor: boolean;
}) {
  const { data, create, notify } = useDemo();
  const [tab, setTab] = useState<Tab>("dashboard"),
    [childId, setChildId] = useState("ALL"),
    [paying, setPaying] = useState<Invoice | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [opened, setOpened] = useState<FamilyReport | null>(null),
    [activeRequest, setActiveRequest] = useState<FamilyRequest | null>(null);
  if (!data) return null;
  const children = familyChildren(data, guardian.id),
    ids = new Set(children.map((c) => c.id));
  const selected = children.filter(
      (c) => childId === "ALL" || c.id === childId,
    ),
    selectedIds = new Set(selected.map((c) => c.id));
  const allInvoices = familyInvoices(data, guardian.id),
    invoices = allInvoices.filter((i) => selectedIds.has(i.studentId));
  const payments = data.payments.filter(
    (p) =>
      ids.has(p.studentId) &&
      allInvoices.some(
        (i) => i.id === p.invoiceId && i.studentId === p.studentId,
      ),
  );
  const balance = allInvoices.reduce(
      (s, i) => s + invoiceOutstanding(i, payments),
      0,
    ),
    displayBalance = invoices.reduce(
      (s, i) => s + invoiceOutstanding(i, payments),
      0,
    );
  const requests = data.familyRequests.filter(
    (r) =>
      r.guardianId === guardian.id &&
      (!sponsor || r.category === "Fees") &&
      (!r.studentId || selectedIds.has(r.studentId)),
  );
  const reports = data.familyReports.filter((r) =>
    selectedIds.has(r.studentId),
  );
  const notices = data.messages.filter((m) =>
    parentNoticeVisible(m, selected, balance),
  );
  const events = data.events
    .filter(familyEventVisible)
    .sort((a, b) => a.date.localeCompare(b.date));
  const visibleTabs = sponsor
    ? TABS.filter((t) => ["dashboard", "fees", "requests"].includes(t.key))
    : TABS;
  const today = new Date().toISOString().slice(0, 10);
  const scopeStudent = (id: string) => children.find((c) => c.id === id);
  function go(next: Tab) {
    setTab(next);
    setError("");
  }
  async function documentPdf(title: string, lines: string[], filename: string) {
    setBusy(true);
    setError("");
    try {
      await downloadFamilyPdf(title, lines, filename);
    } catch {
      setError("The document could not be generated. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function invoicePdf(invoice: Invoice) {
    if (!scopeStudent(invoice.studentId)) return;
    void documentPdf(
      `Invoice ${invoice.invoiceNumber}`,
      [
        `Pupil: ${fullName(scopeStudent(invoice.studentId)!)}`,
        `Session: ${invoice.session} / ${termLabel(invoice.term)}`,
        `Due: ${invoice.dueDate}`,
        ...invoice.items.map((i) => `${i.label}: ${amountText(i.amount)}`),
        `Total: ${amountText(invoiceTotal(invoice))}`,
        `Outstanding: ${amountText(invoiceOutstanding(invoice, payments))}`,
      ],
      `invoice-${invoice.invoiceNumber.replaceAll("/", "-")}.pdf`,
    );
  }
  function receiptPdf(payment: Payment) {
    if (
      payment.status !== "CONFIRMED" ||
      !payments.some((p) => p.id === payment.id)
    )
      return;
    void documentPdf(
      `Receipt ${payment.receiptNumber}`,
      [
        `Pupil: ${fullName(scopeStudent(payment.studentId)!)}`,
        `Amount: ${amountText(payment.amount)}`,
        `Reference: ${payment.reference}`,
        `Payment date: ${payment.paidAt}`,
        `Method: ${payment.method}`,
        "Status: confirmed in the demonstration ledger. This document does not certify an actual bank transaction.",
      ],
      `receipt-${payment.id}.pdf`,
    );
  }
  async function submitTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paying || busy) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const amount = Number(form.get("amount")),
        reference = String(form.get("reference") ?? "").trim();
      const invoice = validateFamilyTransfer(
        data!,
        guardian,
        paying.id,
        amount,
        reference,
      );
      const paidAt = String(form.get("date") ?? ""),
        bank = String(form.get("bank") ?? "").trim(),
        sender = String(form.get("sender") ?? "").trim();
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(paidAt) ||
        paidAt > today ||
        !sender ||
        !bank
      )
        throw new Error(
          "Enter the transfer date (not in the future), sender and bank.",
        );
      const file = form.get("evidence") as File;
      const evidenceDataUrl = await readFamilyEvidence(file);
      create("payments", {
        studentId: invoice.studentId,
        invoiceId: invoice.id,
        amount,
        method: "BANK_TRANSFER",
        reference,
        bank,
        status: "PENDING_REVIEW",
        paidAt,
        recordedBy: `Family submission: ${guardian.fullName}`,
        receiptNumber: `PENDING-${uid("claim")}`,
        submittedByGuardianId: guardian.id,
        senderName: sender,
        evidenceName: file.name,
        evidenceDataUrl,
      });
      setPaying(null);
      notify(
        "Payment evidence submitted",
        "success",
        "Added to the bursary transfer-review queue. Fees are not marked paid until school confirmation.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      f = new FormData(form);
    setError("");
    const studentId = String(f.get("student") ?? "") || null,
      category = String(f.get("category")) as FamilyRequest["category"],
      subject = String(f.get("subject") ?? "").trim(),
      body = String(f.get("body") ?? "").trim(),
      absenceDate = String(f.get("absenceDate") ?? "");
    if (
      (studentId && !ids.has(studentId)) ||
      !categories.includes(category) ||
      (sponsor && category !== "Fees") ||
      subject.length < 3 ||
      body.length < 5
    ) {
      setError("Choose a linked pupil and complete the subject and message.");
      return;
    }
    if (category === "Absence" && (!studentId || !absenceDate)) {
      setError("Choose a child and absence date.");
      return;
    }
    create("familyRequests", {
      guardianId: guardian.id,
      studentId,
      category,
      subject,
      body,
      absenceDate: category === "Absence" ? absenceDate : undefined,
      status: "OPEN",
      createdAt: new Date().toISOString(),
      replies: [],
    });
    form.reset();
    notify(
      "Request submitted",
      "success",
      "The school service desk can review it under Communications. Attendance and verified profile records are unchanged.",
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {!sponsor && (
            <Avatar
              name={guardian.fullName}
              src={profilePhoto("guardians", guardian)}
              size="lg"
            />
          )}
          <div>
            <h3 className="text-lg font-bold text-upwa-navy">
              Welcome, {guardian.title} {guardian.fullName}
            </h3>
            <p className="text-sm text-slate-500">
              {children.length} linked child(ren) ·{" "}
              {sponsor
                ? "Financial sponsor preview"
                : "Parent / guardian preview"}
            </p>
          </div>
        </div>
        <label className="text-sm font-semibold">
          Viewing
          <select
            className={`${inputClass} mt-1`}
            value={childId}
            onChange={(e) => {
              setChildId(e.target.value);
              setOpened(null);
              setActiveRequest(null);
            }}
          >
            <option value="ALL">All children</option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {fullName(c)} · {c.className} {c.arm}
              </option>
            ))}
          </select>
        </label>
      </div>
      <TabBar
        tabs={visibleTabs}
        active={tab}
        onChange={(key) => go(key as Tab)}
      />
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      {children.length === 0 ? (
        <Card>
          No children are linked to this household. A school administrator must
          verify and create the family link; entering an admission number is not
          sufficient.
        </Card>
      ) : (
        <>
          {tab === "dashboard" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Family balance"
                  value={naira(displayBalance)}
                  note="Only confirmed payments reduce fees"
                  icon={<CreditCard size={20} />}
                />
                <StatCard
                  label="Payments awaiting review"
                  value={String(
                    payments.filter(
                      (p) =>
                        selectedIds.has(p.studentId) &&
                        p.status === "PENDING_REVIEW",
                    ).length,
                  )}
                  note="Evidence is not bank confirmation"
                  icon={<Inbox size={20} />}
                  tone="orange"
                />
                <StatCard
                  label={
                    sponsor ? "Open fee enquiries" : "Open family requests"
                  }
                  value={String(
                    requests.filter((r) => r.status !== "RESOLVED").length,
                  )}
                  note="School responses appear in Requests"
                  icon={<HeartHandshake size={20} />}
                  tone="green"
                />
                {!sponsor && (
                  <StatCard
                    label="Published reports"
                    value={String(reports.length)}
                    note="Gradebook drafts are not displayed"
                    icon={<GraduationCap size={20} />}
                  />
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {selected.map((c) => (
                  <Card key={c.id}>
                    <div className="flex items-center gap-3">
                      {!sponsor && (
                        <Avatar
                          name={fullName(c)}
                          src={profilePhoto("students", c)}
                          size="lg"
                        />
                      )}
                      <div>
                        <h4 className="font-bold text-upwa-navy">
                          {fullName(c)}
                        </h4>
                        <p className="text-sm text-slate-500">
                          {c.className} {c.arm} · {c.admissionNumber}
                        </p>
                      </div>
                    </div>
                    {!sponsor && (
                      <p className="mt-3 text-sm">
                        Today:{" "}
                        {data.attendance
                          .find((a) => a.studentId === c.id && a.date === today)
                          ?.status.replaceAll("_", " ") ??
                          "Register not yet recorded"}
                      </p>
                    )}
                    <p className="mt-2 text-sm">
                      Outstanding:{" "}
                      <strong>
                        {naira(
                          allInvoices
                            .filter((i) => i.studentId === c.id)
                            .reduce(
                              (s, i) => s + invoiceOutstanding(i, payments),
                              0,
                            ),
                        )}
                      </strong>
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setChildId(c.id);
                          go("fees");
                        }}
                      >
                        View fees
                      </Button>
                      {!sponsor && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setChildId(c.id);
                            go("results");
                          }}
                        >
                          Progress
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              {!sponsor && (
                <Card>
                  <h4 className="font-bold">Latest notices</h4>
                  {notices.slice(0, 3).map((n) => (
                    <p key={n.id} className="mt-3 text-sm">
                      {n.subject}
                    </p>
                  ))}
                  {!notices.length && (
                    <p className="mt-2 text-sm text-slate-500">
                      No published notices for the selected children.
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => go("notices")}
                  >
                    Notices & calendar →
                  </Button>
                </Card>
              )}
            </>
          )}
          {tab === "children" && !sponsor && (
            <div className="grid gap-4 lg:grid-cols-2">
              {selected.map((c) => {
                const teacher = data.staff.find(
                  (s) =>
                    s.role === "Class Teacher" &&
                    s.assignedClass.replaceAll(" ", "") ===
                      `${c.className}${c.arm}`.replaceAll(" ", ""),
                );
                return (
                  <Card key={c.id}>
                    <div className="mb-4 flex items-center gap-4">
                      <Avatar
                        name={fullName(c)}
                        src={profilePhoto("students", c)}
                        size="lg"
                      />
                      <div>
                        <h4 className="font-bold text-upwa-navy">
                          {fullName(c)}
                        </h4>
                        <StatusBadge status={c.status} />
                      </div>
                    </div>
                    <DetailRow label="Admission number">
                      {c.admissionNumber}
                    </DetailRow>
                    <DetailRow label="Class / arm">
                      {c.className} {c.arm}
                    </DetailRow>
                    <DetailRow label="Division">
                      {/^(JSS|SSS)/.test(c.className)
                        ? "Secondary"
                        : "Early Years & Primary"}
                    </DetailRow>
                    <DetailRow label="House">{c.house}</DetailRow>
                    <DetailRow label="Date of birth">
                      {formatDate(c.dateOfBirth)}
                    </DetailRow>
                    <DetailRow label="Class teacher">
                      {teacher
                        ? `${teacher.title} ${teacher.firstName} ${teacher.lastName}`
                        : "Contact the school office"}
                    </DetailRow>
                    <DetailRow label="Guardian">
                      {guardian.fullName} · {guardian.relationship}
                    </DetailRow>
                    <DetailRow label="Contact">
                      {guardian.phone} · {guardian.email}
                    </DetailRow>
                    <p className="mt-3 text-xs text-slate-500">
                      Medical and custody records are not exposed in this
                      preview. Verified profile changes must be reviewed by the
                      school.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setChildId(c.id);
                        go("requests");
                      }}
                    >
                      Request a correction
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
          {tab === "consent" && !sponsor && <FamilyConsentPanel key={`${guardian.id}-${childId}`} guardianId={guardian.id} childId={childId} />}
          {tab === "pickup" && !sponsor && <FamilyPickupPanel key={`${guardian.id}-${childId}`} guardianId={guardian.id} childId={childId} />}
          {tab === "fees" && (
            <>
              <FamilyTransferAllocation guardianId={guardian.id} />
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-upwa-navy">
                      Invoices & family account
                    </h4>
                    <p className="mt-1 text-sm text-slate-500">
                      Only school-confirmed payments settle an invoice. Never
                      pay to bank details supplied in an unverified message.
                    </p>
                  </div>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() =>
                      void documentPdf(
                        "Family statement of account",
                        [
                          `Household: ${guardian.fullName}`,
                          ...invoices.map(
                            (i) =>
                              `${i.invoiceNumber} / ${fullName(scopeStudent(i.studentId)!)} / billed ${amountText(invoiceTotal(i))} / due ${amountText(invoiceOutstanding(i, payments))}`,
                          ),
                          `Outstanding: ${amountText(displayBalance)}`,
                        ],
                        `family-statement-${guardian.id}.pdf`,
                      )
                    }
                  >
                    Download statement
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {invoices.map((i) => (
                    <div
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                    >
                      <div>
                        <p className="font-semibold">
                          {fullName(scopeStudent(i.studentId)!)} ·{" "}
                          {i.invoiceNumber}
                        </p>
                        <p className="text-sm text-slate-500">
                          {i.session} / {termLabel(i.term)} · Due{" "}
                          {formatDate(i.dueDate)}
                        </p>
                        <p className="mt-1 text-sm">
                          Billed {naira(invoiceTotal(i))} · Outstanding{" "}
                          {naira(invoiceOutstanding(i, payments))}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => invoicePdf(i)}
                        >
                          Invoice PDF
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setError("");
                            setPaying(i);
                          }}
                        >
                          Submit transfer evidence
                        </Button>
                      </div>
                    </div>
                  ))}
                  {!invoices.length && (
                    <p className="text-sm text-slate-500">
                      No invoices issued for these children.
                    </p>
                  )}
                </div>
                <p className="mt-4 rounded-lg bg-upwa-blue-50 p-3 text-xs text-upwa-blue-900">
                  Demonstration only: no real payment is collected. Online
                  payment and verified school bank details are not configured in
                  this family preview. Submit sample evidence to demonstrate
                  bursary review.
                </p>
              </Card>
              <Card>
                <h4 className="font-bold">Payment history & receipts</h4>
                <div className="mt-3 space-y-3">
                  {payments
                    .filter((p) => selectedIds.has(p.studentId))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            {fullName(scopeStudent(p.studentId)!)} ·{" "}
                            {naira(p.amount)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.reference} · {formatDate(p.paidAt)}
                          </p>
                          <div className="mt-1">
                            <Badge
                              tone={
                                p.status === "CONFIRMED"
                                  ? "green"
                                  : p.status === "REJECTED"
                                    ? "red"
                                    : "orange"
                              }
                            >
                              {p.status === "PENDING_REVIEW"
                                ? "Under school review"
                                : p.status === "CONFIRMED"
                                  ? "Verified in demo ledger"
                                  : p.status === "REVERSED" ? "Reversed — contact Fees" : "Rejected — contact Fees"}
                            </Badge>
                          </div>
                          {p.evidenceName && (
                            <p className="mt-1 text-xs text-slate-500">
                              Evidence: {p.evidenceName}
                            </p>
                          )}
                        </div>
                        {p.status === "CONFIRMED" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => receiptPdf(p)}
                          >
                            Receipt PDF
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-500">
                            No verified receipt available
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </Card>
            </>
          )}
          {tab === "results" && !sponsor && (
            <>
              <Card>
                <h4 className="font-bold">Published reports</h4>
                <p className="mt-1 text-sm text-slate-500">
                  These are saved publications. Editing the gradebook does not
                  silently change a published report. The school must republish
                  corrections.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {reports.map((r) => (
                    <div key={r.id} className="rounded-xl border p-4">
                      <p className="font-semibold">{r.studentName}</p>
                      <p className="text-sm text-slate-500">
                        {r.session} · {termLabel(r.term)} · {r.className}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Published {formatDate(r.publishedAt.slice(0, 10))} · {r.workflowId?`Reviewed version ${r.version}`:'Earlier demonstration sample — approval history not recorded'}
                      </p>
                      {r.approvedBy&&<p className="mt-1 text-xs text-slate-500">Approved by {r.approvedBy}{r.approvedAt?` · ${formatDate(r.approvedAt.slice(0,10))}`:''}</p>}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setOpened(r)}
                      >
                        View published report
                      </Button>
                    </div>
                  ))}
                </div>
                {!reports.length && (
                  <p className="mt-3 text-sm text-slate-500">
                    No report has been published for these children. Early Years
                    developmental assessments are entered by the school; draft
                    scores are not shown here.
                  </p>
                )}
              </Card>
              <Card>
                <h4 className="font-bold">Attendance</h4>
                {selected.map((c) => {
                  const records = data.attendance
                      .filter((a) => a.studentId === c.id)
                      .sort((a, b) => b.date.localeCompare(a.date)),
                    summary = attendanceSummary(records);
                  return (
                    <div key={c.id} className="mt-4">
                      <p className="font-semibold">{fullName(c)}</p>
                      <p className="text-sm text-slate-500">
                        Present {summary.present} · Late {summary.late} · Absent{" "}
                        {summary.absent} · Excused {summary.excused}
                      </p>
                      <div className="mt-2 max-h-48 overflow-auto">
                        {records.map((a) => (
                          <div
                            key={a.id}
                            className="flex justify-between gap-3 border-b py-2 text-sm"
                          >
                            <span>{formatDate(a.date)}</span>
                            <StatusBadge status={a.status} />
                          </div>
                        ))}
                      </div>
                      {!records.length && (
                        <p className="text-sm text-slate-500">
                          No attendance recorded yet.
                        </p>
                      )}
                    </div>
                  );
                })}
                <p className="mt-3 text-xs text-slate-500">
                  Use Requests → Absence to provide an explanation. Submitting
                  an explanation does not edit the register.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => go("requests")}
                >
                  Explain an absence
                </Button>
              </Card>
            </>
          )}
          {tab === "notices" && !sponsor && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <h4 className="mb-3 flex items-center gap-2 font-bold">
                  <Inbox size={18} />
                  School notices
                </h4>
                {notices.map((n) => (
                  <article key={n.id} className="mb-4 rounded-xl border p-4">
                    <h5 className="font-semibold">{n.subject}</h5>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(n.sentAt.slice(0, 10))} · {n.audience}
                    </p>
                    <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">
                      {n.body}
                    </p>
                  </article>
                ))}
                {!notices.length && (
                  <p className="text-sm text-slate-500">
                    No published notices for this selection.
                  </p>
                )}
              </Card>
              <Card>
                <h4 className="mb-3 flex items-center gap-2 font-bold">
                  <CalendarDays size={18} />
                  Family calendar
                </h4>
                <p className="mb-3 text-xs text-slate-500">
                  School-wide family events. Staff-only and unrecognised
                  audiences are not displayed.
                </p>
                {events.map((e) => (
                  <article key={e.id} className="mb-3 rounded-xl border p-4">
                    <Badge tone={e.date >= today ? "blue" : "neutral"}>
                      {e.date >= today ? "Upcoming" : "Past event"}
                    </Badge>
                    <h5 className="mt-2 font-semibold">{e.title}</h5>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(e.date)} · {e.venue}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      {e.description}
                    </p>
                  </article>
                ))}
              </Card>
            </div>
          )}
          {tab === "requests" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <h4 className="font-bold">Send an enquiry or request</h4>
                <form
                  key={childId}
                  onSubmit={submitRequest}
                  className="mt-4 space-y-3"
                >
                  <label className="block text-sm font-semibold">
                    Child
                    <select
                      name="student"
                      className={`${inputClass} mt-1`}
                      defaultValue={childId === "ALL" ? "" : childId}
                    >
                      <option value="">Whole household</option>
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {fullName(c)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold">
                    Topic
                    <select name="category" className={`${inputClass} mt-1`}>
                      {(sponsor ? ["Fees"] : categories).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  {!sponsor && (
                    <label className="block text-sm font-semibold">
                      Absence date (for absence explanations)
                      <input
                        type="date"
                        name="absenceDate"
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                  )}
                  <label className="block text-sm font-semibold">
                    Subject
                    <input
                      required
                      minLength={3}
                      maxLength={120}
                      name="subject"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Message
                    <textarea
                      required
                      minLength={5}
                      maxLength={2000}
                      name="body"
                      className={`${inputClass} mt-1`}
                      rows={4}
                    />
                  </label>
                  <Button type="submit">Submit request</Button>
                </form>
                <p className="mt-3 text-xs text-slate-500">
                  No SMS or email is sent. Your request appears in the
                  demonstration school service desk.
                </p>
              </Card>
              <Card>
                <h4 className="font-bold">Your requests</h4>
                {requests.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setActiveRequest(r)}
                    className="mt-3 block w-full rounded-xl border p-4 text-left hover:bg-slate-50"
                  >
                    <p className="font-semibold">{r.subject}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {r.category} · {formatDate(r.createdAt.slice(0, 10))}
                    </p>
                    <Badge tone={r.status === "RESOLVED" ? "green" : "orange"}>
                      {r.status.replaceAll("_", " ")}
                    </Badge>
                    <p className="mt-2 text-xs text-slate-500">
                      {r.replies.length} response(s) · View conversation
                    </p>
                  </button>
                ))}
                {!requests.length && (
                  <p className="mt-3 text-sm text-slate-500">
                    No requests submitted.
                  </p>
                )}
              </Card>
            </div>
          )}
        </>
      )}
      <Modal
        open={Boolean(paying)}
        onClose={() => {
          if (!busy) {
            setPaying(null);
            setError("");
          }
        }}
        title="Submit bank-transfer evidence"
        subtitle={paying?.invoiceNumber}
      >
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Use sample documents only. Evidence will be stored in this browser and
          sent to the demo bursary queue, not verified against a real bank.
        </p>
        <form onSubmit={submitTransfer} className="space-y-3">
          <label className="block text-sm font-semibold">
            Amount (NGN)
            <input
              name="amount"
              required
              type="number"
              min="0.01"
              max="100000000"
              step="0.01"
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className="block text-sm font-semibold">
            Transfer date
            <input
              name="date"
              required
              type="date"
              max={today}
              className={`${inputClass} mt-1`}
            />
          </label>
          {[
            ["sender", "Sender’s full name"],
            ["bank", "Sender’s bank"],
            ["reference", "Bank transaction reference"],
          ].map(([name, label]) => (
            <label key={name} className="block text-sm font-semibold">
              {label}
              <input
                name={name}
                required
                maxLength={160}
                className={`${inputClass} mt-1`}
              />
            </label>
          ))}
          <label className="block text-sm font-semibold">
            Sample transfer evidence (PDF/JPEG/PNG, up to 350 KB)
            <input
              name="evidence"
              required
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="mt-2 block w-full text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit for school review"}
          </Button>
        </form>
      </Modal>
      <Modal
        open={Boolean(opened)}
        onClose={() => setOpened(null)}
        title={opened ? `${opened.studentName} · published report` : ""}
      >
        {opened && !sponsor && (
          <>
            <p className="text-sm text-slate-500">
              {opened.session} · {termLabel(opened.term)} · {opened.className}
            </p>
            <p className="mt-2 text-xs text-slate-500">{opened.workflowId?`Reviewed version ${opened.version} · Approved by ${opened.approvedBy} · Published ${opened.publishedAt}`:'Earlier demonstration sample; approval history was not recorded.'}</p>
            {opened.kind === "DEVELOPMENTAL" ? (
              <p className="mt-3">Developmental assessment: {opened.comment}</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="p-2">Subject</th>
                      <th className="p-2">Total</th>
                      <th className="p-2">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {opened.rows.map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">{r.subject}</td>
                        <td className="p-2">{r.score}</td>
                        <td className="p-2">{r.grade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3">{opened.comment}</p>
              </div>
            )}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void documentPdf(
                  "Published pupil report",
                  [
                    opened.studentName,
                    opened.className,
                    `${opened.session} / ${termLabel(opened.term)}`,
                    ...opened.rows.map(
                      (r) => `${r.subject}: ${r.score} / ${r.grade}`,
                    ),
                    opened.comment,
                    `Published: ${opened.publishedAt}`,
                    opened.workflowId?`Reviewed version ${opened.version} / approved by ${opened.approvedBy} / ${opened.approvedAt}`:'Earlier demonstration sample; approval history not recorded.',
                  ],
                  `report-${opened.studentId}.pdf`,
                )
              }
            >
              Download report PDF
            </Button>
          </>
        )}
      </Modal>
      <Modal
        open={Boolean(activeRequest)}
        onClose={() => setActiveRequest(null)}
        title="Family request conversation"
      >
        {activeRequest && (
          <FamilyConversation
            key={activeRequest.id}
            id={activeRequest.id}
            guardianId={guardian.id}
          />
        )}
      </Modal>
    </div>
  );
}

function FamilyConversation({
  id,
  guardianId,
}: {
  id: string;
  guardianId: string;
}) {
  const { data, update } = useDemo();
  const [reply, setReply] = useState("");
  const request = data?.familyRequests.find(
    (r) => r.id === id && r.guardianId === guardianId,
  );
  if (!request) return null;
  return (
    <div className="space-y-3">
      <h4 className="font-bold">{request.subject}</h4>
      <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">
        {request.body}
      </p>
      {request.absenceDate && (
        <p className="text-sm">
          Absence date: {formatDate(request.absenceDate)}
        </p>
      )}
      <Badge>{request.status.replaceAll("_", " ")}</Badge>
      {request.replies.map((r, i) => (
        <div
          key={i}
          className={`rounded-lg p-3 text-sm ${r.by === "SCHOOL" ? "bg-upwa-blue-50" : "bg-slate-50"}`}
        >
          <strong>{r.by === "SCHOOL" ? "School" : "Family"}</strong>
          <p className="whitespace-pre-wrap">{r.body}</p>
          <p className="mt-1 text-xs text-slate-500">
            {formatDate(r.at.slice(0, 10))}
          </p>
        </div>
      ))}
      {request.status !== "RESOLVED" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reply.trim().length < 2) return;
            update("familyRequests", request.id, {
              replies: [
                ...request.replies,
                {
                  by: "FAMILY",
                  body: reply.trim(),
                  at: new Date().toISOString(),
                },
              ],
              status: "OPEN",
            });
            setReply("");
          }}
        >
          <label className="block text-sm font-semibold">
            Reply
            <textarea
              required
              minLength={2}
              maxLength={2000}
              rows={3}
              className={`${inputClass} mt-1`}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
          </label>
          <Button type="submit" size="sm">
            Send reply
          </Button>
        </form>
      ) : (
        <p className="text-sm text-slate-500">
          This request is resolved. Submit a new request if you need further
          help.
        </p>
      )}
    </div>
  );
}
