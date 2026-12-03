import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseStatus, LookupKind, Role } from "@prisma/client";
import {
  assertCaseAccess,
  assignCaseToMeAction,
  toggleUrgentAction,
  updateAttachmentNoteAction,
  updateCaseDetailsAction,
  uploadAttachmentAction,
} from "@/app/actions/cases";
import { addEvidenceAction } from "@/app/actions/evidence";
import { CaseProgressBar, currentTaskLabel } from "@/components/CaseProgressBar";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { FileUploadBox } from "@/components/FileUploadBox";
import { canPeerReview } from "@/lib/access";
import {
  LAB_STATUS_LABELS,
  labelCaseType,
  labelDeviceType,
} from "@/lib/constants";
import { fmtDate, fmtDateOnly } from "@/lib/format";
import { listLookups } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";

export default async function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ caseNumber: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { caseNumber } = await params;
  const sp = await searchParams;
  const decoded = decodeURIComponent(caseNumber);
  const access = await assertCaseAccess(decoded);
  if (!access) notFound();
  const { user, case: c, isLab } = access;
  const canEditDetails =
    isLab ||
    (user.role === Role.SUBMITTER &&
      c.createdById === user.id &&
      c.status === CaseStatus.SUBMITTED);
  const editing = canEditDetails && sp.edit === "1";
  const taskAtHand = currentTaskLabel(c.tasks, c.status === CaseStatus.CLOSED);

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
            <span className="inline-flex rounded bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-950">
              {taskAtHand}
            </span>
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
          {canEditDetails && !editing ? (
            <Link
              href={`/cases/${c.caseNumber}?edit=1`}
              className="inline-flex items-center rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white hover:bg-teal-900"
            >
              Edit case
            </Link>
          ) : null}
          {editing ? (
            <Link
              href={`/cases/${c.caseNumber}`}
              className="inline-flex items-center rounded border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Cancel edit
            </Link>
          ) : null}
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

      <CaseProgressBar
        caseNumber={decoded}
        tasks={c.tasks}
        isLab={isLab}
        canActOnReviews={canPeerReview(user, c.assignedToId)}
        isAssigneeExaminer={
          c.assignedToId === user.id && user.role === Role.EXAMINER
        }
        caseStatus={c.status}
      />

      <div className="space-y-6">
        <Card title="Case details">
          {editing ? (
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
                  defaultValue={c.incidentDate ? c.incidentDate.toISOString().slice(0, 10) : ""}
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
                <TextInput name="subjectWorkLocation" defaultValue={c.subjectWorkLocation || ""} />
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
              <div className="sm:col-span-2 flex gap-2">
                <Button type="submit">Save case updates</Button>
                <Link
                  href={`/cases/${c.caseNumber}`}
                  className="inline-flex items-center rounded border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
                >
                  Cancel
                </Link>
              </div>
            </form>
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Case type</dt>
                <dd>{labelCaseType(c.caseType)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Incident date</dt>
                <dd>{fmtDateOnly(c.incidentDate)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Organization / Division</dt>
                <dd>
                  {c.organization || "—"} / {c.division || "—"}
                </dd>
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
              <div>
                <dt className="text-slate-500">Work location / BU / role</dt>
                <dd>
                  {[c.subjectWorkLocation, c.subjectBu, c.subjectRole].filter(Boolean).join(" · ") ||
                    "—"}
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
              {c.sensitiveDataExpected ? (
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Sensitive data expected</dt>
                  <dd>{c.sensitiveDataExpected}</dd>
                </div>
              ) : null}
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
          <ul className="space-y-3 text-sm">
            {c.attachments.map((a) => (
              <li key={a.id} className="rounded border border-slate-200 px-3 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <a
                      className="font-medium text-teal-900 underline"
                      href={`/api/attachments/${a.id}`}
                    >
                      {a.filename}
                    </a>
                    <div className="text-slate-500">
                      {(a.sizeBytes / 1024).toFixed(1)} KB · {fmtDate(a.createdAt)}
                      {a.uploadedBy ? ` · ${a.uploadedBy.name}` : ""}
                    </div>
                    {a.sha256Hash ? (
                      <p className="mt-1 break-all font-mono text-xs text-slate-500">
                        SHA256: {a.sha256Hash}
                      </p>
                    ) : null}
                    {a.note ? <p className="mt-1 text-slate-700">{a.note}</p> : null}
                  </div>
                </div>
                {canEditDetails ? (
                  <form
                    action={async (fd) => {
                      "use server";
                      await updateAttachmentNoteAction(a.id, fd);
                    }}
                    className="mt-2 flex flex-wrap items-end gap-2"
                  >
                    <div className="min-w-[220px] flex-1">
                      <Field label="Note / what is this?">
                        <TextInput name="note" defaultValue={a.note || ""} />
                      </Field>
                    </div>
                    <Button type="submit" variant="secondary">
                      Save note
                    </Button>
                  </form>
                ) : null}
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
              className="mt-4 space-y-3"
              encType="multipart/form-data"
            >
              <FileUploadBox name="file" noteName="note" />
              {isLab ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="submitterVisible" className="size-4" />
                  Visible to submitter
                </label>
              ) : null}
              <Button type="submit">Upload</Button>
            </form>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
