"use client";
import { useState } from "react";
import { useDemo } from "../store";
import { Badge, Button, Card, DetailRow, Modal, inputClass } from "../ui";
import { formatDate, fullName } from "../format";
import type { FamilyRequest } from "../types";

/** School-side demonstration workflow paired with Family Portal enquiries. */
export function FamilyServiceDesk() {
  const { data, update, notify } = useDemo();
  const [selected, setSelected] = useState(""),
    [reply, setReply] = useState(""),
    [filter, setFilter] = useState("ALL");
  if (!data) return null;
  const requests = data.familyRequests ?? [];
  const active = requests.find((r) => r.id === selected);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-upwa-navy">
            Family service desk
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Review family enquiries and absence/correction requests. Replying
            here updates the family preview; it does not automatically change
            attendance, medical or registry records.
          </p>
        </div>
        <label className="text-sm font-semibold">
          Filter
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={`${inputClass} mt-1`}
          >
            <option value="ALL">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="AWAITING_PARENT">Awaiting parent</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </label>
      </div>
      <div className="mt-4 space-y-3">
        {requests
          .filter((r) => filter === "ALL" || r.status === filter)
          .map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setSelected(r.id);
                setReply("");
              }}
              className="block w-full rounded-xl border p-4 text-left hover:bg-slate-50"
            >
              <p className="font-semibold">{r.subject}</p>
              <p className="my-1 text-sm text-slate-500">
                {data.guardians.find((g) => g.id === r.guardianId)?.fullName ??
                  "Family contact removed"}{" "}
                · {r.category} · {formatDate(r.createdAt.slice(0, 10))}
              </p>
              <Badge tone={r.status === "RESOLVED" ? "green" : "orange"}>
                {r.status.replaceAll("_", " ")}
              </Badge>
            </button>
          ))}
      </div>
      {!requests.length && (
        <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
          No family requests yet. Open Family Portal → Requests & messages and
          submit a sample enquiry.
        </p>
      )}
      <Modal
        open={Boolean(active)}
        onClose={() => setSelected("")}
        title={active?.subject ?? "Family enquiry"}
      >
        {active && (
          <div className="space-y-3">
            <DetailRow label="Family">
              {data.guardians.find((g) => g.id === active.guardianId)
                ?.fullName ?? "Removed family"}
            </DetailRow>
            <DetailRow label="Child">
              {data.students.find((s) => s.id === active.studentId)
                ? fullName(
                    data.students.find((s) => s.id === active.studentId)!,
                  )
                : "Whole household / removed record"}
            </DetailRow>
            <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">
              {active.body}
            </p>
            {active.absenceDate && (
              <p className="text-sm">
                Absence date: {formatDate(active.absenceDate)}
              </p>
            )}
            {active.replies.map((r, i) => (
              <div className="rounded-lg border p-3 text-sm" key={i}>
                <strong>{r.by === "FAMILY" ? "Family" : "School"}</strong>
                <p className="whitespace-pre-wrap">{r.body}</p>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  status = String(f.get("status")) as FamilyRequest["status"];
                if (
                  reply.trim().length < 2 ||
                  !["OPEN", "AWAITING_PARENT", "RESOLVED"].includes(status)
                )
                  return;
                update("familyRequests", active.id, {
                  status,
                  replies: [
                    ...active.replies,
                    {
                      by: "SCHOOL",
                      body: reply.trim(),
                      at: new Date().toISOString(),
                    },
                  ],
                });
                setReply("");
                notify(
                  "School reply saved",
                  "success",
                  "The selected family can see the response in Requests & messages.",
                );
              }}
              className="space-y-3"
            >
              <label className="block text-sm font-semibold">
                School response
                <textarea
                  className={`${inputClass} mt-1`}
                  required
                  minLength={2}
                  maxLength={2000}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={4}
                />
              </label>
              <label className="block text-sm font-semibold">
                Next status
                <select
                  name="status"
                  key={active.id + active.status}
                  defaultValue={
                    active.status === "RESOLVED"
                      ? "RESOLVED"
                      : "AWAITING_PARENT"
                  }
                  className={`${inputClass} mt-1`}
                >
                  <option value="OPEN">Open</option>
                  <option value="AWAITING_PARENT">Awaiting parent</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              </label>
              <Button type="submit">Save response</Button>
            </form>
          </div>
        )}
      </Modal>
    </Card>
  );
}
