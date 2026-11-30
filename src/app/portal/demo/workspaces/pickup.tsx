"use client";
import { useState, type FormEvent } from "react";
import { useDemo } from "../store";
import {
  availablePickupPeople,
  pickupChildren,
  pickupStatus,
  pickupToday,
} from "../pickup";
import { DEMO_PORTRAITS } from "../photos";
import { fullName, uid } from "../format";
import { readFamilyEvidence, downloadFamilyPdf } from "../family-downloads";
import { Badge, Button, Card, inputClass, TabBar } from "../ui";
import type { DemoData, PickupAuthorisation } from "../types";
// Native images support both bundled samples and browser-local uploads.
// eslint-disable-next-line @next/next/no-img-element
const photo = (a: PickupAuthorisation) => (
  <img
    src={a.photoDataUrl}
    alt={`Sample collector: ${a.collectorName}`}
    className="h-24 w-24 rounded-xl border object-cover"
  />
);
const warning = (
  <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
    Demonstration only. These browser-local records and selectable staff roles
    do not authorise a real child’s release. Use fictional details/photos only.
    Actual pickup requires the school’s safeguarding, verified guardian contact
    and in-person identity procedures. No SMS, OTP or real security alert is
    sent.
  </p>
);
function PickupHistory({ auth }: { auth: PickupAuthorisation }) {
  return (
    <details className="mt-3 text-xs text-slate-500">
      <summary className="cursor-pointer font-semibold">
        Request / decision history
      </summary>
      {auth.history.map((h, i) => (
        <p className="mt-2" key={i}>
          {h.at} · {h.by} · {h.action}: {h.note}
        </p>
      ))}
    </details>
  );
}
async function handoverPdf(data: DemoData, studentId?: string) {
  const events = (data.pickupHandovers ?? []).filter(
    (h) => !studentId || h.studentId === studentId,
  );
  await downloadFamilyPdf(
    "Pickup handover register",
    events.length
      ? events.flatMap((h) => [
          `${h.at} (WAT day ${h.day}) / ${h.outcome}`,
          `${h.studentName} / presented: ${h.presentedName}`,
          `Staff: ${h.staffName} / permission: ${h.authorisationId ?? "No valid permission"}`,
          `Checks: photo ${h.photoChecked ? "confirmed" : "not confirmed"}, identity ${h.identityChecked ? "confirmed" : "not confirmed"}`,
          `${h.reason} ${h.note}`,
        ])
      : ["No handovers or blocked attempts recorded."],
    "pickup-register.pdf",
  );
}
export function FamilyPickupPanel({
  guardianId,
  childId = "ALL",
}: {
  guardianId: string;
  childId?: string;
}) {
  const { data, commitPickup, notify } = useDemo();
  const [samplePhoto, setSamplePhoto] = useState(
      "/demo-portraits/adult-woman.jpg",
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notes, setNotes] = useState<Record<string, string>>({});
  if (!data) return null;
  const children = pickupChildren(data, guardianId).filter(
      (s) => childId === "ALL" || s.id === childId,
    ),
    ids = new Set(children.map((s) => s.id)),
    today = pickupToday();
  const requests = (data.pickupAuthorisations ?? []).filter(
    (a) => a.guardianId === guardianId && ids.has(a.studentId),
  );
  const events = (data.pickupHandovers ?? []).filter((h) =>
    ids.has(h.studentId),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      f = new FormData(form);
    setError("");
    setBusy(true);
    try {
      const file = f.get("photo") as File;
      let photoDataUrl = samplePhoto,
        photoName = "Fictional sample collector photograph";
      if (file?.size) {
        if (!["image/jpeg", "image/png"].includes(file.type))
          throw new Error("Attach a fictional collector JPEG or PNG photo.");
        photoDataUrl = await readFamilyEvidence(file);
        photoName = file.name;
      } else if (!samplePhoto)
        throw new Error(
          "Select a fictional sample or upload a collector photo.",
        );
      const result = commitPickup({
        type: "REQUEST_PICKUP",
        id: uid("pickup"),
        guardianId,
        studentId: String(f.get("studentId")),
        collectorName: String(f.get("collectorName") ?? ""),
        relationship: String(f.get("relationship") ?? ""),
        phone: String(f.get("phone") ?? ""),
        photoName,
        photoDataUrl,
        validFrom: String(f.get("validFrom")),
        validTo: String(f.get("validTo")),
        reason: String(f.get("reason") ?? ""),
      });
      if (!result.ok) throw new Error(result.error);
      form.reset();
      notify(
        "Pickup request sent for school review",
        "success",
        "The collector cannot be selected at the gate until school approval and the validity period.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function revoke(id: string) {
    const result = commitPickup({
      type: "REVOKE_PICKUP",
      id,
      guardianId,
      note: notes[id] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      "Pickup request withdrawn / permission revoked",
      "success",
      "This person is no longer available for gate handover. Original requests and handover records are retained.",
    );
  }
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-xl font-bold text-upwa-navy">Pickup permissions</h3>
        <p className="mt-2 text-sm text-slate-600">
          Request a named collector for a linked Primary / Early Years child.
          Requests are not permissions until the school reviews them. Dates use
          West Africa Time (WAT). A request can cover up to 31 calendar days.
        </p>
        {warning}
        {!children.length ? (
          <p className="mt-4 text-sm">
            No active Primary / Early Years child is in this selection.
            Secondary pickup arrangements are not covered by this workflow.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold">
              Child
              <select
                aria-label="Pickup child"
                name="studentId"
                required
                className={`${inputClass} mt-1`}
              >
                {children.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fullName(s)} · {s.className}
                  </option>
                ))}
              </select>
            </label>
            {(
              [
                ["collectorName", "Collector’s full name", "text"],
                ["relationship", "Relationship to child", "text"],
                ["phone", "Collector’s phone", "tel"],
              ] as const
            ).map(([name, label, type]) => (
              <label key={name} className="block text-sm font-semibold">
                {label}
                <input
                  className={`${inputClass} mt-1`}
                  name={name}
                  type={type}
                  required
                  minLength={2}
                  maxLength={name === "phone" ? 25 : 120}
                />
              </label>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["validFrom", "Valid from"],
                  ["validTo", "Valid through"],
                ] as const
              ).map(([name, label]) => (
                <label key={name} className="block text-sm font-semibold">
                  {label} (WAT)
                  <input
                    name={name}
                    type="date"
                    required
                    min={today}
                    defaultValue={today}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              ))}
            </div>
            <label className="block text-sm font-semibold">
              Reason / pickup arrangement
              <textarea
                name="reason"
                required
                minLength={10}
                maxLength={1000}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="block text-sm font-semibold">
              Fictional sample collector photograph
              <select
                aria-label="Sample collector photo"
                className={`${inputClass} mt-1`}
                value={samplePhoto}
                onChange={(e) => setSamplePhoto(e.target.value)}
              >
                <option value="">Upload my own fictional sample instead</option>
                {[...DEMO_PORTRAITS.women, ...DEMO_PORTRAITS.men].map(
                  (name, index) => (
                    <option key={name} value={`/demo-portraits/${name}.jpg`}>
                      Fictional adult {index + 1}
                    </option>
                  ),
                )}
              </select>
            </label>
            {samplePhoto &&
              photo({
                collectorName: "fictional adult sample",
                photoDataUrl: samplePhoto,
              } as PickupAuthorisation)}
            <label className="block text-sm font-semibold">
              Or upload a fictional collector photograph (JPEG/PNG, up to 350
              KB)
              <input
                name="photo"
                type="file"
                required={!samplePhoto}
                accept="image/jpeg,image/png"
                className="mt-2 block w-full text-sm"
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? "Submitting…" : "Request pickup permission"}
            </Button>
          </form>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </Card>
      <Card>
        <h4 className="font-bold">Requests & approved collectors</h4>
        {!requests.length && (
          <p className="mt-3 text-sm text-slate-500">
            No pickup requests for the selected child(ren).
          </p>
        )}
        <div className="mt-3 space-y-4">
          {requests.map((a) => (
            <div key={a.id} className="rounded-xl border p-3 text-sm">
              <div className="flex flex-wrap items-start gap-3">
                {photo(a)}
                <div className="min-w-0">
                  <p className="font-bold">
                    {a.collectorName} · {a.relationship}
                  </p>
                  <p>
                    {children.find((s) => s.id === a.studentId)?.firstName} ·{" "}
                    {a.validFrom} – {a.validTo} WAT
                  </p>
                  <Badge
                    tone={
                      pickupStatus(a) === "ACTIVE"
                        ? "green"
                        : a.status === "REVOKED" || a.status === "REJECTED"
                          ? "red"
                          : "orange"
                    }
                  >
                    {pickupStatus(a).replaceAll("_", " ")}
                  </Badge>
                  <p className="mt-2">
                    {a.reviewNote ??
                      "Awaiting school review; not valid for collection."}
                  </p>
                </div>
              </div>
              {["PENDING_REVIEW", "APPROVED"].includes(a.status) && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold">
                    Withdrawal / revocation reason
                    <textarea
                      aria-label={`Family revocation note ${a.id}`}
                      className={`${inputClass} mt-1`}
                      maxLength={1000}
                      value={notes[a.id] ?? ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [a.id]: e.target.value })
                      }
                    />
                  </label>
                  <Button
                    className="mt-2"
                    size="sm"
                    variant="dangerOutline"
                    disabled={(notes[a.id] ?? "").trim().length < 10}
                    onClick={() => revoke(a.id)}
                  >
                    Withdraw / revoke permission
                  </Button>
                </div>
              )}
              <PickupHistory auth={a} />
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <h4 className="font-bold">Collection & blocked-attempt history</h4>
        {!events.length && (
          <p className="mt-2 text-sm text-slate-500">
            No collection events for this selection.
          </p>
        )}
        {events.map((h) => (
          <div key={h.id} className="mt-3 rounded-xl border p-3 text-sm">
            <p className="font-semibold">
              {h.studentName} ·{" "}
              {h.outcome === "RELEASED"
                ? "Demonstration handover recorded"
                : "Collection blocked — school follow-up required"}
            </p>
            <p className="mt-1">
              {h.day} WAT · {h.presentedName} · Staff: {h.staffName}
            </p>
            <p className="mt-1 text-xs">{h.reason}</p>
          </div>
        ))}
      </Card>
    </div>
  );
}
export function PickupGateWorkspace() {
  const { data, commitPickup, notify } = useDemo();
  const [tab, setTab] = useState("review"),
    [staffId, setStaffId] = useState(""),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [contacts, setContacts] = useState<Record<string, boolean>>({}),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [studentId, setStudentId] = useState(""),
    [authorisationId, setAuth] = useState(""),
    [presentedName, setName] = useState(""),
    [photoChecked, setPhoto] = useState(false),
    [identityChecked, setIdentity] = useState(false),
    [gateNote, setGateNote] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return null;
  const today = pickupToday(),
    children = pickupChildren(data),
    student = children.find((s) => s.id === studentId),
    requests = data.pickupAuthorisations ?? [],
    events = data.pickupHandovers ?? [],
    people = availablePickupPeople(data, studentId, today),
    auth = people.find((a) => a.id === authorisationId),
    staff = data.staff.filter((s) => s.status === "ACTIVE"),
    blocked = events.filter((h) => h.day === today && h.outcome === "BLOCKED");
  function review(id: string, decision: "APPROVE" | "REJECT") {
    const result = commitPickup({
      type: "REVIEW_PICKUP",
      id,
      decision,
      staffId,
      note: notes[id] ?? "",
      guardianContactChecked: contacts[id] === true,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify(
      decision === "APPROVE"
        ? "Pickup request approved in demonstration"
        : "Pickup request rejected",
      "success",
    );
  }
  function revoke(id: string) {
    const result = commitPickup({
      type: "REVOKE_PICKUP",
      id,
      staffId,
      note: notes[id] ?? "",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    notify("Pickup permission revoked", "success");
  }
  function record() {
    const result = commitPickup({
      type: "RECORD_HANDOVER",
      id: uid("handover"),
      studentId,
      authorisationId,
      presentedName,
      staffId,
      photoChecked,
      identityChecked,
      note: gateNote,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.blocked) {
      setError(result.message ?? "Collection blocked.");
      notify(
        "Collection blocked — school follow-up required",
        "danger",
        result.message,
      );
    } else {
      setError("");
      setPhoto(false);
      setIdentity(false);
      setName("");
      setGateNote("");
      notify("Demonstration handover recorded", "success", result.message);
    }
  }
  async function download() {
    setBusy(true);
    try {
      await handoverPdf(data!);
    } catch {
      setError("Could not generate the pickup register.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-2xl font-bold text-upwa-navy">
          Pickup & gate handover
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Primary / Early Years · {today} WAT. Review family requests, verify an
          approved collector and retain handover/blocked-attempt records.
        </p>
        {warning}
        <label className="mt-4 block text-sm font-semibold">
          Acting school staff (simulated role, not authentication)
          <select
            aria-label="Pickup acting staff"
            className={`${inputClass} mt-1`}
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
          >
            <option value="">Select active staff</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} {s.firstName} {s.lastName} · {s.role}
              </option>
            ))}
          </select>
        </label>
        {blocked.length > 0 && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-800"
          >
            {blocked.length} blocked collection attempt(s) today. Keep children
            with staff and follow the school escalation procedure. No external
            alert was sent.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </Card>
      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {
            key: "review",
            label: "Requests & permissions",
            count: requests.filter((a) => a.status === "PENDING_REVIEW").length,
          },
          { key: "gate", label: "Gate verification" },
          { key: "history", label: "Handover register", count: events.length },
        ]}
      />
      {tab === "review" && (
        <Card>
          <h3 className="font-bold">Family pickup requests</h3>
          {!requests.length && (
            <p className="mt-3 text-sm text-slate-500">
              No requests yet. Use Family Portal → Pickup permissions to submit
              a fictional collector.
            </p>
          )}
          <div className="mt-3 space-y-4">
            {requests.map((a) => {
              const pupil = data.students.find((s) => s.id === a.studentId),
                guardian = data.guardians.find((g) => g.id === a.guardianId);
              return (
                <div key={a.id} className="rounded-xl border p-4 text-sm">
                  <div className="flex flex-wrap items-start gap-4">
                    {photo(a)}
                    <div>
                      <p className="font-bold">
                        {a.collectorName} · {a.relationship} · {pickupStatus(a)}
                      </p>
                      <p>
                        {pupil ? fullName(pupil) : "Pupil record missing"} ·{" "}
                        {pupil?.admissionNumber}
                      </p>
                      <p>
                        {a.validFrom} – {a.validTo} WAT · Collector phone:{" "}
                        {a.phone}
                      </p>
                      <p className="mt-2">Request: {a.reason}</p>
                      <p className="mt-2 text-xs font-semibold">
                        Existing school guardian contact:{" "}
                        {guardian?.fullName ?? "Missing guardian"} ·{" "}
                        {guardian?.phone ?? "No phone"}. Do not rely on the
                        collector’s new phone for authorisation.
                      </p>
                    </div>
                  </div>
                  {a.status === "PENDING_REVIEW" && (
                    <label className="mt-3 flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        aria-label={`Guardian contact checked ${a.id}`}
                        checked={contacts[a.id] ?? false}
                        onChange={(e) =>
                          setContacts({ ...contacts, [a.id]: e.target.checked })
                        }
                      />
                      I followed the school’s established guardian contact /
                      safeguarding checks (simulated).
                    </label>
                  )}
                  {["APPROVED", "PENDING_REVIEW"].includes(a.status) && (
                    <>
                      <label className="mt-3 block text-sm font-semibold">
                        Review / revocation note
                        <textarea
                          aria-label={`School pickup note ${a.id}`}
                          className={`${inputClass} mt-1`}
                          maxLength={1000}
                          value={notes[a.id] ?? ""}
                          onChange={(e) =>
                            setNotes({ ...notes, [a.id]: e.target.value })
                          }
                        />
                      </label>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {a.status === "PENDING_REVIEW" && (
                          <>
                            <Button
                              size="sm"
                              disabled={
                                !staffId ||
                                !contacts[a.id] ||
                                (notes[a.id] ?? "").trim().length < 10
                              }
                              onClick={() => review(a.id, "APPROVE")}
                            >
                              Approve pickup request
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={
                                !staffId ||
                                (notes[a.id] ?? "").trim().length < 10
                              }
                              onClick={() => review(a.id, "REJECT")}
                            >
                              Reject pickup request
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          disabled={
                            !staffId || (notes[a.id] ?? "").trim().length < 10
                          }
                          onClick={() => revoke(a.id)}
                        >
                          Revoke / close permission
                        </Button>
                      </div>
                    </>
                  )}
                  <PickupHistory auth={a} />
                </div>
              );
            })}
          </div>
        </Card>
      )}
      {tab === "gate" && (
        <Card>
          <h3 className="font-bold">
            Verify a collector — no exception override
          </h3>
          <label className="mt-3 block text-sm font-semibold">
            Find pupil by name or admission number
            <input
              aria-label="Gate pupil search"
              className={`${inputClass} mt-1`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-sm font-semibold">
            Pupil
            <select
              aria-label="Gate pupil"
              className={`${inputClass} mt-1`}
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                setAuth("");
                setName("");
                setPhoto(false);
                setIdentity(false);
              }}
            >
              <option value="">Select pupil</option>
              {children
                .filter(
                  (s) =>
                    !search ||
                    `${fullName(s)} ${s.admissionNumber}`
                      .toLowerCase()
                      .includes(search.toLowerCase()) ||
                    s.id === studentId,
                )
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {fullName(s)} · {s.admissionNumber} · {s.className}
                  </option>
                ))}
            </select>
          </label>
          {student && (
            <>
              <p className="mt-3 text-sm font-semibold">
                {fullName(student)} · {student.admissionNumber} ·{" "}
                {student.className} {student.arm}
              </p>
              {events.some(
                (h) =>
                  h.studentId === studentId &&
                  h.day === today &&
                  h.outcome === "RELEASED",
              ) && (
                <p className="mt-2 text-sm font-semibold text-rose-700">
                  A handover is already recorded today. Further collection
                  attempts will be blocked.
                </p>
              )}
              <label className="mt-3 block text-sm font-semibold">
                Active school-approved collector
                <select
                  aria-label="Gate approved collector"
                  className={`${inputClass} mt-1`}
                  value={authorisationId}
                  onChange={(e) => {
                    setAuth(e.target.value);
                    setPhoto(false);
                    setIdentity(false);
                  }}
                >
                  <option value="">No approved collector selected</option>
                  {people.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.collectorName} · {a.relationship}
                    </option>
                  ))}
                </select>
              </label>
              {!people.length && (
                <p className="mt-2 text-sm text-amber-900">
                  No active permission for this child today. Pending, future,
                  expired and revoked requests cannot be used. Keep the child
                  with staff and contact school leadership.
                </p>
              )}
              {auth && (
                <div className="mt-3 flex flex-wrap items-start gap-3 rounded-xl border p-3">
                  {photo(auth)}
                  <div className="text-sm">
                    <p className="font-bold">{auth.collectorName}</p>
                    <p>
                      {auth.relationship} · Valid through {auth.validTo} WAT
                    </p>
                  </div>
                </div>
              )}
              <label className="mt-3 block text-sm font-semibold">
                Name presented in person
                <input
                  aria-label="Gate presented name"
                  className={`${inputClass} mt-1`}
                  value={presentedName}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="mt-3 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  aria-label="Gate photo checked"
                  checked={photoChecked}
                  onChange={(e) => setPhoto(e.target.checked)}
                />
                Staff compared the person in front of them with the approved
                photograph (simulated).
              </label>
              <label className="mt-3 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  aria-label="Gate identity checked"
                  checked={identityChecked}
                  onChange={(e) => setIdentity(e.target.checked)}
                />
                Staff completed the school’s in-person identity / safeguarding
                procedure (simulated). Do not enter ID document numbers.
              </label>
              <label className="mt-3 block text-sm font-semibold">
                Staff note (no sensitive ID details)
                <textarea
                  aria-label="Gate staff note"
                  className={`${inputClass} mt-1`}
                  maxLength={500}
                  value={gateNote}
                  onChange={(e) => setGateNote(e.target.value)}
                />
              </label>
              <Button
                className="mt-3"
                disabled={!staffId || presentedName.trim().length < 2}
                onClick={record}
              >
                Check & record demonstration handover
              </Button>
              <p className="mt-2 text-xs text-slate-500">
                Missing permission, name mismatch, incomplete checks or a
                duplicate handover records a BLOCKED attempt, not a release.
              </p>
            </>
          )}
        </Card>
      )}
      {tab === "history" && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold">Handover / blocked-attempt register</h3>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void download()}
            >
              Download pickup register
            </Button>
          </div>
          {!events.length && (
            <p className="mt-3 text-sm text-slate-500">
              No gate actions recorded.
            </p>
          )}
          {events.map((h) => (
            <div key={h.id} className="mt-3 rounded-xl border p-3 text-sm">
              <p className="font-bold">
                {h.outcome} · {h.studentName}
              </p>
              <p>
                {h.at} · WAT day {h.day} · Presented: {h.presentedName}
              </p>
              <p>
                Recorded by {h.staffName} · Permission{" "}
                {h.authorisationId ?? "not valid"}
              </p>
              <p className="mt-1">{h.reason}</p>
              {h.note && <p className="mt-1 text-xs">Staff note: {h.note}</p>}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
