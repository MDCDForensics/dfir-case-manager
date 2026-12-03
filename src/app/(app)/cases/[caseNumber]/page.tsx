import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseStatus, LookupKind, Role, TaskStatus, TaskType } from "@prisma/client";
import {
  assertCaseAccess,
  assignCaseToMeAction,
  completeTaskAction,
  startTaskAction,
  toggleUrgentAction,
  updateCaseDetailsAction,
  updateCaseStatusAction,
  uploadAttachmentAction,
} from "@/app/actions/cases";
import { addEvidenceAction } from "@/app/actions/evidence";
import { CaseProgressBar } from "@/components/CaseProgressBar";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { StatusBadge } from "@/components/StatusBadge";
import { canPeerReview } from "@/lib/access";
import {
  ATTACHMENT_KIND_LABELS,
  LAB_STATUS_LABELS,
  REVIEW_TASKS,
  STATUS_LABELS,
  TASK_LABELS,
  TASK_STATUS_LABELS,
  labelCaseType,
  labelDeviceType,
} from "@/lib/constants";
import { fmtDate, fmtDateOnly } from "@/lib/format";
import { listLookups } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";

function toLocalInput(d?: Date | null) {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
  const canEditDetails =
    isLab ||
    (user.role === Role.SUBMITTER &&
      c.createdById === user.id &&
      c.status === CaseStatus.SUBMITTED);

  const [locations, deviceTypes, caseTypes] = await Promise.all([
    prisma.evidenceLocation.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    listLookups(LookupKind.DEVICE_TYPE),
    listLookups(LookupKind.CASE_TYPE),
  ]);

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
            {labelCaseType(c.caseType)} · Requestor {c.requestorName}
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

      <CaseProgressBar tasks={c.tasks} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Case details">
            {canEditDetails ? (
              <form
                action={async (fd) => {
                  "use server";
                  await updateCaseDetailsAction(decoded, fd);
                }}
                className="grid gap-3 sm:grid-cols-2"
              >
                <Field label="Case type">
                  <Select name="caseType" defaultValue={c.caseType}>
                    {[c.caseType, ...caseTypes.map((t) => t.value)]
                      .filter((v, i, a) => a.indexOf(v) === i)
                      .map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Or add new case type">
                  <TextInput name="newCaseType" />
                </Field>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    name="urgent"
                    className="size-4"
                    defaultChecked={c.urgent}
                  />
                  Urgent
                </label>
                <Field label="Requestor name" required>
                  <TextInput name="requestorName" required defaultValue={c.requestorName} />
                </Field>
                <Field label="Requestor phone">
                  <TextInput name="requestorPhone" defaultValue={c.requestorPhone || ""} />
                </Field>
                <Field label="Requestor email" required>
                  <TextInput
                    name="requestorEmail"
                    type="email"
                    required
                    defaultValue={c.requestorEmail}
                  />
                </Field>
                <Field label="Requestor address">
                  <TextInput name="requestorAddress" defaultValue={c.requestorAddress || ""} />
                </Field>
                <Field label="Incident date">
                  <TextInput
                    name="incidentDate"
                    type="date"
                    defaultValue={
                      c.incidentDate ? c.incidentDate.toISOString().slice(0, 10) : ""
                    }
                  />
                </Field>
                <Field label="Organization">
                  <TextInput name="organization" defaultValue={c.organization || ""} />
                </Field>
                <Field label="Division">
                  <TextInput name="division" defaultValue={c.division || ""} />
                </Field>
                <Field label="Subject name">
                  <TextInput name="subjectName" defaultValue={c.subjectName || ""} />
                </Field>
                <Field label="Employee ID">
                  <TextInput name="subjectEmployeeId" defaultValue={c.subjectEmployeeId || ""} />
                </Field>
                <Field label="Work location">
                  <TextInput
                    name="subjectWorkLocation"
                    defaultValue={c.subjectWorkLocation || ""}
                  />
                </Field>
                <Field label="Business unit">
                  <TextInput name="subjectBu" defaultValue={c.subjectBu || ""} />
                </Field>
                <Field label="Subject role">
                  <TextInput name="subjectRole" defaultValue={c.subjectRole || ""} />
                </Field>
                <Field label="Sensitive data expected">
                  <TextInput
                    name="sensitiveDataExpected"
                    defaultValue={c.sensitiveDataExpected || ""}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Synopsis" required>
                    <TextArea name="synopsis" required rows={4} defaultValue={c.synopsis} />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Questions">
                    <TextArea name="questions" rows={3} defaultValue={c.questions || ""} />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" variant="secondary">
                    Save case updates
                  </Button>
                </div>
              </form>
            ) : (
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
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Synopsis</dt>
                  <dd className="whitespace-pre-wrap">{c.synopsis}</dd>
                </div>
              </dl>
            )}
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
                        {labelDeviceType(e.deviceType)}
                        {e.manufacturer || e.model
                          ? ` · ${[e.manufacturer, e.model].filter(Boolean).join(" ")}`
                          : ""}
                        {e.location ? ` · ${e.location.name}` : ""}
                        {` · ${LAB_STATUS_LABELS[e.labStatus]}`}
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
                    <Select name="deviceType" required defaultValue={deviceTypes[0]?.value || ""}>
                      {deviceTypes.map((t) => (
                        <option key={t.id} value={t.value}>
                          {t.value}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Or add new device type">
                    <TextInput name="newDeviceType" />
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
                  <Field label="Item locker number">
                    <Select name="locationId" defaultValue="">
                      <option value="">— Select —</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Or add new locker">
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

          <Card title={user.role === Role.SUBMITTER ? "Reports & attachments" : "Attachments"}>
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
            {canEditDetails ? (
              <form
                action={async (fd) => {
                  "use server";
                  await uploadAttachmentAction(decoded, fd);
                }}
                className="mt-4 grid gap-3 sm:grid-cols-2"
                encType="multipart/form-data"
              >
                <Field label="File" required>
                  <TextInput name="file" type="file" required />
                </Field>
                <Field label="What is it?">
                  <Select name="kind" defaultValue="ARTIFACT">
                    {Object.entries(ATTACHMENT_KIND_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </Field>
                {isLab ? (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" name="submitterVisible" className="size-4" />
                    Visible to submitter (reports are always visible)
                  </label>
                ) : null}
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
                  const canAct = !isReview || canPeerReview(user, c.assignedToId);
                  const canStart =
                    canAct &&
                    (t.status === TaskStatus.PENDING || t.status === TaskStatus.IN_PROGRESS);
                  const canComplete = canAct && t.status !== TaskStatus.COMPLETED;
                  return (
                    <li key={t.id} className="rounded border border-slate-100 p-3 text-sm">
                      <p className="font-medium">{TASK_LABELS[t.type]}</p>
                      <p className="text-slate-500">
                        {TASK_STATUS_LABELS[t.status]}
                        {t.completedBy ? ` · ${t.completedBy.name}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Start: {fmtDate(t.startedAt)} · Complete: {fmtDate(t.completedAt)}
                      </p>
                      {isReview &&
                      c.assignedToId === user.id &&
                      user.role === Role.EXAMINER ? (
                        <p className="mt-1 text-xs text-amber-700">
                          Peer review only — another examiner must complete this.
                        </p>
                      ) : null}
                      {canStart || canComplete ? (
                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-2">
                          {canStart && t.status !== TaskStatus.COMPLETED ? (
                            <form
                              action={async (fd) => {
                                "use server";
                                await startTaskAction(decoded, t.type, fd);
                              }}
                              className="grid gap-2"
                            >
                              <Field label="Start date / time">
                                <TextInput
                                  name="startedAt"
                                  type="datetime-local"
                                  defaultValue={toLocalInput(t.startedAt) || toLocalInput(new Date())}
                                />
                              </Field>
                              <Button type="submit" variant="secondary">
                                {t.status === TaskStatus.IN_PROGRESS ? "Update start" : "Start task"}
                              </Button>
                            </form>
                          ) : null}
                          {canComplete ? (
                            <form
                              action={async (fd) => {
                                "use server";
                                await completeTaskAction(decoded, t.type, fd);
                              }}
                              className="grid gap-2"
                            >
                              <Field label="Completion date / time">
                                <TextInput
                                  name="completedAt"
                                  type="datetime-local"
                                  defaultValue={toLocalInput(new Date())}
                                />
                              </Field>
                              <Field label="Notes">
                                <TextInput name="notes" defaultValue={t.notes || ""} />
                              </Field>
                              <Button type="submit">Complete task</Button>
                            </form>
                          ) : null}
                        </div>
                      ) : null}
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
