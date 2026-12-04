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
import { addCaseNoteAction } from "@/app/actions/notes";
import { createSubsequentSubmissionAction } from "@/app/actions/submissions";
import { CaseProgressBar, currentTaskLabel } from "@/components/CaseProgressBar";
import { DuplicateTagWarning } from "@/components/DuplicateTagWarning";
import { EvidenceCustodyPanel } from "@/components/EvidenceCustodyPanel";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { FileUploadBox } from "@/components/FileUploadBox";
import { IntakeFieldSummary, IntakeFormFields } from "@/components/IntakeFormFields";
import { NoteComposer } from "@/components/NoteComposer";
import { canPeerReview } from "@/lib/access";
import { labelCaseType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { getIntakeFormSchema, readCustomFields } from "@/lib/form-schema";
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

  const [locations, deviceTypes, caseTypes, cocParties, formSections, caseNoteTemplates] =
    await Promise.all([
      prisma.evidenceLocation.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      listLookups(LookupKind.DEVICE_TYPE),
      listLookups(LookupKind.CASE_TYPE),
      listLookups(LookupKind.COC_PARTY),
      getIntakeFormSchema(),
      prisma.noteTemplate.findMany({
        where: { active: true, scope: "CASE" },
        orderBy: { name: "asc" },
      }),
    ]);
  const customFields = readCustomFields(c.customFields);
  const intakeValues = {
    caseType: c.caseType,
    urgent: c.urgent,
    requestorName: c.requestorName,
    requestorPhone: c.requestorPhone,
    requestorEmail: c.requestorEmail,
    requestorAddress: c.requestorAddress,
    incidentDate: c.incidentDate?.toISOString() || "",
    organization: c.organization,
    division: c.division,
    subjectName: c.subjectName,
    subjectEmployeeId: c.subjectEmployeeId,
    subjectWorkLocation: c.subjectWorkLocation,
    subjectBu: c.subjectBu,
    subjectRole: c.subjectRole,
    sensitiveDataExpected: c.sensitiveDataExpected,
    synopsis: c.synopsis,
    questions: c.questions,
    ...customFields,
  };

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
        {editing ? (
          <form
            action={async (fd) => {
              "use server";
              await updateCaseDetailsAction(decoded, fd);
            }}
            className="space-y-6"
          >
            <IntakeFormFields
              sections={formSections}
              caseTypes={[c.caseType, ...caseTypes.map((t) => t.value)]
                .filter((v, i, a) => a.indexOf(v) === i)
                .map((v) => ({ id: v, value: v }))}
              values={intakeValues}
            />
            <div className="flex gap-2">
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
          <Card title="Case details">
            <IntakeFieldSummary
              sections={formSections}
              values={{
                ...intakeValues,
                caseType: labelCaseType(c.caseType),
              }}
            />
          </Card>
        )}

        <Card>
          <EvidenceCustodyPanel
            caseNumber={decoded}
            isLab={isLab}
            userName={user.name}
            parties={cocParties.map((p) => ({ id: p.id, value: p.value }))}
            locations={locations.map((l) => ({
              id: l.id,
              name: l.name,
              parentId: l.parentId,
              sortOrder: l.sortOrder,
              active: l.active,
            }))}
            evidence={c.evidence.map((e) => ({
              id: e.id,
              evidenceNumber: e.evidenceNumber,
              deviceType: e.deviceType,
              manufacturer: e.manufacturer,
              model: e.model,
              labStatus: e.labStatus,
              location: e.location ? { id: e.location.id, name: e.location.name } : null,
              custodyEvents: e.custodyEvents.map((ev) => ({
                id: ev.id,
                eventDate: ev.eventDate,
                objectType: ev.objectType,
                releasedBy: ev.releasedBy,
                receivedBy: ev.receivedBy,
                locationPurpose: ev.locationPurpose,
                notes: ev.notes,
                createdBy: ev.createdBy ? { name: ev.createdBy.name } : null,
              })),
            }))}
          />

          {isLab ? (
            <>
              <details className="mt-4 rounded border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm font-medium">Add evidence item</summary>
                <form
                  id="add-evidence-form"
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
                  <div className="sm:col-span-2">
                    <DuplicateTagWarning formId="add-evidence-form" />
                  </div>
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

              <details className="mt-3 rounded border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Subsequent submission
                </summary>
                <p className="mt-2 text-xs text-slate-600">
                  Log additional evidence received after the original intake (works on open or closed
                  cases). Optionally create the first item in the same step.
                </p>
                <form
                  id="subsequent-submission-form"
                  action={async (fd) => {
                    "use server";
                    await createSubsequentSubmissionAction(decoded, fd);
                  }}
                  className="mt-3 grid gap-3 sm:grid-cols-2"
                >
                  <Field label="Submission label" required>
                    <TextInput
                      name="label"
                      required
                      defaultValue={`Subsequent submission ${(c.submissions?.length || 0) + 1}`}
                    />
                  </Field>
                  <Field label="Received at">
                    <TextInput
                      name="receivedAt"
                      type="datetime-local"
                      defaultValue={new Date().toISOString().slice(0, 16)}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Notes">
                      <TextArea name="notes" rows={2} />
                    </Field>
                  </div>
                  <Field label="First item device type (optional)">
                    <Select name="deviceType" defaultValue="">
                      <option value="">— Add item later —</option>
                      {deviceTypes.map((t) => (
                        <option key={t.id} value={t.value}>
                          {t.value}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Or new device type">
                    <TextInput name="newDeviceType" />
                  </Field>
                  <Field label="Property tag">
                    <TextInput name="propertyTag" />
                  </Field>
                  <Field label="Service tag">
                    <TextInput name="serviceTag" />
                  </Field>
                  <div className="sm:col-span-2">
                    <DuplicateTagWarning formId="subsequent-submission-form" />
                  </div>
                  <Field label="Manufacturer">
                    <TextInput name="manufacturer" />
                  </Field>
                  <Field label="Model">
                    <TextInput name="model" />
                  </Field>
                  <Field label="Locker">
                    <Select name="locationId" defaultValue="">
                      <option value="">— Select —</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Description">
                    <TextInput name="description" />
                  </Field>
                  <div className="sm:col-span-2">
                    <Button type="submit">Record subsequent submission</Button>
                  </div>
                </form>
                {c.submissions.length > 0 ? (
                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
                    {c.submissions.map((s) => (
                      <li key={s.id}>
                        <span className="font-medium">{s.label}</span>
                        <span className="text-slate-500">
                          {" "}
                          · {fmtDate(s.receivedAt)} · {s.createdBy.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </details>
            </>
          ) : null}
        </Card>

        <Card title="Case notes">
          <ul className="space-y-3">
            {c.caseNotes.map((n) => (
              <li key={n.id} className="rounded border border-slate-100 px-3 py-2 text-sm">
                <div className="text-xs text-slate-500">
                  {fmtDate(n.createdAt)} · {n.createdBy.name}
                  {n.action ? ` · ${n.action}` : ""}
                  {n.privileged ? " · Privileged" : ""}
                </div>
                <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
            {c.caseNotes.length === 0 ? (
              <li className="text-sm text-slate-500">No case notes yet.</li>
            ) : null}
          </ul>
          {isLab ? (
            <NoteComposer
              showPrivileged
              templates={caseNoteTemplates}
              action={async (fd) => {
                "use server";
                await addCaseNoteAction(decoded, fd);
              }}
            />
          ) : null}
        </Card>

        <Card title="Activity">
          <ul className="space-y-2 text-sm">
            {c.auditLogs.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-2 border-b border-slate-50 py-2">
                <span className="text-slate-500">{fmtDate(a.createdAt)}</span>
                <span className="font-medium text-slate-800">{a.action}</span>
                <span className="text-slate-600">{a.user?.name || "System"}</span>
                {a.detail ? <span className="text-slate-500">· {a.detail}</span> : null}
              </li>
            ))}
            {c.auditLogs.length === 0 ? (
              <li className="text-slate-500">No activity recorded for this case yet.</li>
            ) : null}
          </ul>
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
