import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CaseStatus,
  Role,
  TaskStatus,
  TaskType,
} from "@prisma/client";
import {
  addCustodyEventAction,
  addEvidenceAction,
  assertCaseAccess,
  assignCaseToMeAction,
  completeTaskAction,
  toggleUrgentAction,
  updateCaseStatusAction,
  uploadAttachmentAction,
} from "@/app/actions/cases";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { SignaturePad } from "@/components/SignaturePad";
import { StatusBadge } from "@/components/StatusBadge";
import { canPeerReview } from "@/lib/access";
import {
  ATTACHMENT_KIND_LABELS,
  CASE_TYPE_LABELS,
  CUSTODY_LABELS,
  EVIDENCE_TYPE_LABELS,
  REVIEW_TASKS,
  STATUS_LABELS,
  TASK_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants";
import { fmtDate, fmtDateOnly } from "@/lib/format";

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
              href={`/cases/${c.caseNumber}/coc`}
              className="inline-flex items-center rounded border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              COC PDF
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
            <ul className="space-y-4">
              {c.evidence.map((e) => (
                <li key={e.id} className="rounded border border-slate-100 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{e.evidenceNumber}</p>
                      <p className="text-sm text-slate-600">
                        {EVIDENCE_TYPE_LABELS[e.type]}
                        {e.make || e.model ? ` · ${[e.make, e.model].filter(Boolean).join(" ")}` : ""}
                        {e.serialNumber ? ` · SN ${e.serialNumber}` : ""}
                        {e.assetTag ? ` · Tag ${e.assetTag}` : ""}
                      </p>
                    </div>
                    {isLab ? (
                      <Link
                        href={`/cases/${c.caseNumber}/label/${e.evidenceNumber}`}
                        className="text-sm text-teal-800 underline"
                      >
                        Print label
                      </Link>
                    ) : null}
                  </div>
                  {isLab ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Custody log
                      </p>
                      {e.custodyEvents.length === 0 ? (
                        <p className="text-sm text-slate-500">No movements logged yet.</p>
                      ) : (
                        <ul className="space-y-2 text-sm">
                          {e.custodyEvents.map((ev) => (
                            <li key={ev.id} className="rounded bg-slate-50 px-3 py-2">
                              <div className="font-medium">{CUSTODY_LABELS[ev.eventType]}</div>
                              <div className="text-slate-600">
                                {ev.fromLocation || "—"} → {ev.toLocation || "—"} · signed{" "}
                                {ev.signedByName} · {fmtDate(ev.createdAt)}
                              </div>
                              {ev.notes ? <div className="text-slate-500">{ev.notes}</div> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>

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
                  <Field label="Type">
                    <Select name="type" defaultValue="LAPTOP">
                      {Object.entries(EVIDENCE_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Make">
                    <TextInput name="make" />
                  </Field>
                  <Field label="Model">
                    <TextInput name="model" />
                  </Field>
                  <Field label="Serial">
                    <TextInput name="serialNumber" />
                  </Field>
                  <Field label="Asset tag">
                    <TextInput name="assetTag" />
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

            {isLab ? (
              <details className="mt-4 rounded border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm font-medium">Log custody movement</summary>
                <form
                  action={async (fd) => {
                    "use server";
                    await addCustodyEventAction(decoded, fd);
                  }}
                  className="mt-3 space-y-3"
                >
                  <Field label="Evidence" required>
                    <Select name="evidenceId" required>
                      {c.evidence.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.evidenceNumber}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Event" required>
                    <Select name="eventType" required>
                      {Object.entries(CUSTODY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="From">
                      <TextInput name="fromLocation" placeholder="FedEx / Intake" />
                    </Field>
                    <Field label="To">
                      <TextInput name="toLocation" placeholder="Evidence cabinet" />
                    </Field>
                  </div>
                  <Field label="Notes">
                    <TextArea name="notes" rows={2} />
                  </Field>
                  <Field label="Signed by name" required>
                    <TextInput name="signedByName" required defaultValue={user.name} />
                  </Field>
                  <SignaturePad required />
                  <Button type="submit">Record movement</Button>
                </form>
              </details>
            ) : null}
          </Card>

          <Card title={user.role === Role.SUBMITTER ? "Reports" : "Attachments"}>
            <ul className="space-y-2 text-sm">
              {c.attachments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded border px-3 py-2">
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
                encType="multipart/form-data"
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
                          {isReview && c.assignedToId === user.id && user.role === Role.EXAMINER ? (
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
              c.tasks.every(
                (t) =>
                  t.type !== TaskType.TECHNICAL_REVIEW &&
                  t.type !== TaskType.ADMIN_REVIEW
                    ? true
                    : t.status === TaskStatus.COMPLETED
              ) &&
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
              <p className="mt-2 text-sm text-slate-500">
                You can view progress and any published reports for this case.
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
