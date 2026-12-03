import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseStatus, Role, TaskStatus, TaskType } from "@prisma/client";
import {
  assertCaseAccess,
  assignCaseToMeAction,
  completeTaskAction,
  toggleUrgentAction,
  updateCaseStatusAction,
  uploadAttachmentAction,
} from "@/app/actions/cases";
import { addEvidenceAction } from "@/app/actions/evidence";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { StatusBadge } from "@/components/StatusBadge";
import { canPeerReview } from "@/lib/access";
import {
  ATTACHMENT_KIND_LABELS,
  CASE_TYPE_LABELS,
  EVIDENCE_TYPE_LABELS,
  REVIEW_TASKS,
  STATUS_LABELS,
  TASK_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants";
import { fmtDate, fmtDateOnly } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ caseNumber: string }>;
}) {
  const { caseNumber } = await params;
  const decoded = decodeURIComponent(caseNumber);
  const access = await assertCaseAccess(decoded);
  if (!access) notFound();
  const { user, case: c, isLab } = access;
  const locations = await prisma.evidenceLocation.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });

  async function assignAction() {
    "use server";
    await assignCaseToMeAction(decoded);
  }
  async function urgentAction() {
    "use server";
    await toggleUrgentAction(decoded);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl">{c.caseNumber}</h1>
            <StatusBadge status={c.status} />
            {c.urgent ? (
              <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
                Urgent
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-slate-600">
            {CASE_TYPE_LABELS[c.caseType]} · Requestor {c.requestorName}
            {c.assignedTo ? ` · Assigned to ${c.assignedTo.name}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isLab && !c.assignedToId ? (
            <form action={assignAction}>
              <Button type="submit">Assign to me</Button>
            </form>
          ) : null}
          {isLab ? (
            <form action={urgentAction}>
              <Button type="submit" variant="secondary">
                {c.urgent ? "Clear urgent" : "Mark urgent"}
              </Button>
            </form>
          ) : null}
          {isLab ? (
            <Link
              href={`/cases/${c.caseNumber}/export`}
              className="inline-flex items-center rounded border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Export case PDF
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Request details">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Organization / Division</dt>
                <dd>
                  {c.organization || "—"} / {c.division || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Incident date</dt>
                <dd>{fmtDateOnly(c.incidentDate)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Requestor contact</dt>
                <dd>
                  {c.requestorEmail}
                  {c.requestorPhone ? ` · ${c.requestorPhone}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Subject</dt>
                <dd>
                  {c.subjectName || "—"}
                  {c.subjectEmployeeId ? ` (${c.subjectEmployeeId})` : ""}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Synopsis</dt>
                <dd className="whitespace-pre-wrap">{c.synopsis}</dd>
              </div>
              {c.questions ? (
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Questions</dt>
                  <dd className="whitespace-pre-wrap">{c.questions}</dd>
                </div>
              ) : null}
            </dl>
          </Card>

          <Card title="Evidence">
            {c.evidence.length === 0 ? (
              <p className="text-sm text-slate-500">
                No evidence yet. Add items after intake — custody stays with each evidence record.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {c.evidence.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link
                        href={`/evidence/${e.evidenceNumber}`}
                        className="font-medium text-teal-900 underline"
                      >
                        {e.evidenceNumber}
                      </Link>
                      <p className="text-sm text-slate-600">
                        {EVIDENCE_TYPE_LABELS[e.deviceType]}
                        {e.manufacturer || e.model
                          ? ` · ${[e.manufacturer, e.model].filter(Boolean).join(" ")}`
                          : ""}
                        {e.location ? ` · ${e.location.name}` : ""}
                      </p>
                    </div>
                    <Link
                      href={`/evidence/${e.evidenceNumber}`}
                      className="text-sm text-teal-800 underline"
                    >
                      Open evidence
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {isLab ? (
              <details className="mt-4 rounded border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm font-medium">Add evidence item</summary>
                <form
                  action={async (fd) => {
                    "use server";
                    await addEvidenceAction(decoded, fd);
                  }}
                  className="mt-3 grid gap-3 sm:grid-cols-2"
                >
                  <Field label="Device type" required>
                    <Select name="deviceType" required defaultValue="LAPTOP">
                      {Object.entries(EVIDENCE_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Manufacturer">
                    <TextInput name="manufacturer" />
                  </Field>
                  <Field label="Model">
                    <TextInput name="model" />
                  </Field>
                  <Field label="Property tag">
                    <TextInput name="propertyTag" />
                  </Field>
                  <Field label="Service tag">
                    <TextInput name="serviceTag" />
                  </Field>
                  <Field label="Item location (locker)">
                    <Select name="locationId" defaultValue="">
                      <option value="">— Select —</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                      <option value="__new__">Add new location…</option>
                    </Select>
                  </Field>
                  <Field label="New location name (if adding)">
                    <TextInput name="newLocationName" placeholder="Cabinet A / Shelf 2" />
                  </Field>
                  <Field label="Description">
                    <TextInput name="description" />
                  </Field>
                  <div className="sm:col-span-2">
                    <Button type="submit">Add evidence</Button>
                  </div>
                </form>
              </details>
            ) : null}
          </Card>

          <Card title={user.role === Role.SUBMITTER ? "Reports" : "Attachments"}>
            <ul className="space-y-2 text-sm">
              {c.attachments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded border px-3 py-2"
                >
                  <div>
                    <a
                      className="font-medium text-teal-900 underline"
                      href={`/api/attachments/${a.id}`}
                    >
                      {a.filename}
                    </a>
                    <div className="text-slate-500">
                      {ATTACHMENT_KIND_LABELS[a.kind]}
                      {a.submitterVisible ? " · visible to submitter" : ""} · {fmtDate(a.createdAt)}
                    </div>
                  </div>
                </li>
              ))}
              {c.attachments.length === 0 ? (
                <li className="text-slate-500">No attachments yet.</li>
              ) : null}
            </ul>
            {isLab ? (
              <form
                action={async (fd) => {
                  "use server";
                  await uploadAttachmentAction(decoded, fd);
                }}
                className="mt-4 grid gap-3 sm:grid-cols-2"
              >
                <Field label="File" required>
                  <TextInput name="file" type="file" required />
                </Field>
                <Field label="Kind">
                  <Select name="kind" defaultValue="ARTIFACT">
                    {Object.entries(ATTACHMENT_KIND_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </Field>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" name="submitterVisible" className="size-4" />
                  Visible to submitter (reports are always visible)
                </label>
                <div>
                  <Button type="submit">Upload</Button>
                </div>
              </form>
            ) : null}
          </Card>
        </div>

        <div className="space-y-6">
          {isLab ? (
            <Card title="Workflow tasks">
              <ul className="space-y-3">
                {c.tasks.map((t) => {
                  const isReview = REVIEW_TASKS.includes(t.type);
                  const canComplete =
                    t.status !== TaskStatus.COMPLETED &&
                    (!isReview || canPeerReview(user, c.assignedToId));
                  return (
                    <li key={t.id} className="rounded border border-slate-100 p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">{TASK_LABELS[t.type]}</p>
                          <p className="text-slate-500">
                            {TASK_STATUS_LABELS[t.status]}
                            {t.completedBy ? ` · ${t.completedBy.name}` : ""}
                            {t.completedAt ? ` · ${fmtDate(t.completedAt)}` : ""}
                          </p>
                          {isReview &&
                          c.assignedToId === user.id &&
                          user.role === Role.EXAMINER ? (
                            <p className="mt-1 text-xs text-amber-700">
                              Peer review only — another examiner must complete this.
                            </p>
                          ) : null}
                        </div>
                        {canComplete ? (
                          <form
                            action={async () => {
                              "use server";
                              await completeTaskAction(decoded, t.type);
                            }}
                          >
                            <Button type="submit" variant="secondary">
                              Complete
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {c.status !== CaseStatus.CLOSED &&
              c.tasks.find((t) => t.type === TaskType.TECHNICAL_REVIEW)?.status ===
                TaskStatus.COMPLETED &&
              c.tasks.find((t) => t.type === TaskType.ADMIN_REVIEW)?.status ===
                TaskStatus.COMPLETED ? (
                <form
                  className="mt-4"
                  action={async () => {
                    "use server";
                    await updateCaseStatusAction(decoded, CaseStatus.CLOSED);
                  }}
                >
                  <Button type="submit">Close case</Button>
                </form>
              ) : null}
            </Card>
          ) : (
            <Card title="Status">
              <p className="text-sm text-slate-600">
                Current status: <strong>{STATUS_LABELS[c.status]}</strong>
              </p>
            </Card>
          )}

          {isLab ? (
            <Card title="Set status">
              <form
                action={async (fd) => {
                  "use server";
                  const status = String(fd.get("status")) as CaseStatus;
                  await updateCaseStatusAction(decoded, status);
                }}
                className="space-y-3"
              >
                <Select name="status" defaultValue={c.status}>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <Button type="submit" variant="secondary">
                  Update status
                </Button>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
