import Link from "next/link";
import { CatalogItemKind, LookupKind, Role } from "@prisma/client";
import { notFound } from "next/navigation";
import { createExaminationAction } from "@/app/actions/exams";
import {
  addEvidenceNoteAction,
  addForensicImageAction,
  assertEvidenceAccess,
  updateEvidenceAction,
  uploadEvidencePhotoAction,
} from "@/app/actions/evidence";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { DuplicateTagWarning } from "@/components/DuplicateTagWarning";
import { EvidenceMovementButton } from "@/components/EvidenceMovementButton";
import { ExpandableFormPanel } from "@/components/ExpandableFormPanel";
import { NoteComposer } from "@/components/NoteComposer";
import { PathLink } from "@/components/PathLink";
import { PhotoGallery } from "@/components/PhotoGallery";
import { SelectOrAdd } from "@/components/SelectOrAdd";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { listLookups } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";

export default async function EvidenceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ evidenceNumber: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { evidenceNumber } = await params;
  const sp = await searchParams;
  const decoded = decodeURIComponent(evidenceNumber);
  const access = await assertEvidenceAccess(decoded);
  if (!access) notFound();
  const { user, evidence: e, isLab } = access;
  const editing = isLab && sp.edit === "1";

  const [locations, deviceTypes, imageTypes, cocParties, noteTemplates, catalog, examiners] =
    await Promise.all([
      prisma.evidenceLocation.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      listLookups(LookupKind.DEVICE_TYPE),
      listLookups(LookupKind.IMAGE_TYPE),
      listLookups(LookupKind.COC_PARTY),
      prisma.noteTemplate.findMany({
        where: { active: true, scope: "EVIDENCE" },
        orderBy: { name: "asc" },
      }),
      prisma.catalogItem.findMany({
        where: { active: true },
        orderBy: [{ kind: "asc" }, { name: "asc" }],
      }),
      prisma.user.findMany({
        where: {
          active: true,
          role: { in: [Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN] },
        },
        orderBy: { name: "asc" },
      }),
    ]);
  const lastMove = [...e.custodyEvents].sort(
    (a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime()
  )[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            <Link href="/evidence" className="underline">
              Evidence
            </Link>{" "}
            /{" "}
            <Link href={`/cases/${e.case.caseNumber}`} className="underline">
              {e.case.caseNumber}
            </Link>
          </p>
          <h1 className="font-display text-3xl">{e.evidenceNumber}</h1>
          <p className="text-slate-600">
            {labelDeviceType(e.deviceType)} ·{" "}
            {[e.manufacturer, e.model].filter(Boolean).join(" ") || "No make/model"}
            {e.location ? ` · ${e.location.name}` : ""} · {LAB_STATUS_LABELS[e.labStatus]}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isLab && !editing ? (
            <Link
              href={`/evidence/${e.evidenceNumber}?edit=1`}
              className="rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white hover:bg-teal-900"
            >
              Edit evidence
            </Link>
          ) : null}
          {editing ? (
            <Link
              href={`/evidence/${e.evidenceNumber}`}
              className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
            >
              Cancel edit
            </Link>
          ) : null}
          {isLab ? (
            <EvidenceMovementButton
              caseNumber={e.case.caseNumber}
              evidenceId={e.id}
              userName={user.name}
              parties={cocParties.map((p) => ({ id: p.id, value: p.value }))}
              previousLocation={lastMove?.locationPurpose || null}
              currentLocker={e.location?.name || null}
              currentLockerId={e.locationId}
              locations={locations.map((l) => ({
                id: l.id,
                name: l.name,
                parentId: l.parentId,
                sortOrder: l.sortOrder,
                active: l.active,
              }))}
            />
          ) : null}
          <Link
            href={`/cases/${e.case.caseNumber}/label/${e.evidenceNumber}`}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            Print label
          </Link>
          <Link
            href={`/evidence/${e.evidenceNumber}/coc`}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            COC PDF
          </Link>
        </div>
      </div>

      <Card title="Evidence details">
        {editing ? (
          <form
            id="evidence-edit-form"
            action={async (fd) => {
              "use server";
              await updateEvidenceAction(decoded, fd);
            }}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Field label="Device type">
              <Select name="deviceType" defaultValue={e.deviceType}>
                {[e.deviceType, ...deviceTypes.map((t) => t.value)]
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Or add new device type">
              <TextInput name="newDeviceType" />
            </Field>
            <Field label="Manufacturer">
              <TextInput name="manufacturer" defaultValue={e.manufacturer || ""} />
            </Field>
            <Field label="Model">
              <TextInput name="model" defaultValue={e.model || ""} />
            </Field>
            <Field label="Property tag">
              <TextInput name="propertyTag" defaultValue={e.propertyTag || ""} />
            </Field>
            <Field label="Service tag">
              <TextInput name="serviceTag" defaultValue={e.serviceTag || ""} />
            </Field>
            <div className="sm:col-span-2">
              <DuplicateTagWarning formId="evidence-edit-form" excludeEvidenceId={e.id} />
            </div>
            <Field label="Item locker number">
              <Select name="locationId" defaultValue={e.locationId || ""}>
                <option value="">— Select —</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Or add new locker">
              <TextInput name="newLocationName" placeholder="Cabinet B / Bin 3" />
            </Field>
            <Field label="Lab status">
              <Select name="labStatus" defaultValue={e.labStatus}>
                {Object.entries(LAB_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Description">
              <TextInput name="description" defaultValue={e.description || ""} />
            </Field>
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit">Save details</Button>
              <Link
                href={`/evidence/${e.evidenceNumber}`}
                className="inline-flex items-center rounded border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
              >
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Device type</dt>
              <dd>{labelDeviceType(e.deviceType)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Manufacturer / Model</dt>
              <dd>{[e.manufacturer, e.model].filter(Boolean).join(" ") || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Property / Service tag</dt>
              <dd>
                {e.propertyTag || "—"} / {e.serviceTag || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Location / status</dt>
              <dd>
                {e.location?.name || "—"} · {LAB_STATUS_LABELS[e.labStatus]}
              </dd>
            </div>
            {e.description ? (
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Description</dt>
                <dd>{e.description}</dd>
              </div>
            ) : null}
          </dl>
        )}
      </Card>

      <Card title="Forensic images">
        <ul className="space-y-3 text-sm">
          {e.forensicImages.map((img) => (
            <li key={img.id} className="rounded border border-slate-100 p-3">
              <p className="font-medium">{img.imageName}</p>
              <p className="text-slate-600">
                {[img.imageType, img.imageSize, img.imagedBy && `by ${img.imagedBy}`, fmtDate(img.imageDate)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {img.md5Hash ? (
                <p className="mt-1 font-mono text-xs text-slate-500">MD5: {img.md5Hash}</p>
              ) : null}
              {img.sha256Hash ? (
                <p className="font-mono text-xs text-slate-500">SHA256: {img.sha256Hash}</p>
              ) : null}
              {img.imageLocation ? (
                <div className="mt-2">
                  <PathLink pathValue={img.imageLocation} />
                </div>
              ) : null}
            </li>
          ))}
          {e.forensicImages.length === 0 ? (
            <li className="text-slate-500">No forensic images logged yet.</li>
          ) : null}
        </ul>
        {isLab ? (
          <ExpandableFormPanel
            className="mt-4"
            buttonLabel="Add forensic image"
            title="Add forensic image"
          >
            <form
              action={async (fd) => {
                "use server";
                await addForensicImageAction(decoded, fd);
              }}
              className="grid gap-3 sm:grid-cols-2"
            >
              <Field label="Image name" required>
                <TextInput
                  name="imageName"
                  required
                  placeholder={`${e.case.caseNumber}.E01`}
                  defaultValue={`${e.case.caseNumber}.E01`}
                />
              </Field>
              <Field label="Image date">
                <TextInput name="imageDate" type="datetime-local" />
              </Field>
              <SelectOrAdd
                label="Image type"
                name="imageType"
                newName="newImageType"
                allowEmpty
                options={imageTypes.map((t) => t.value)}
                defaultValue={imageTypes[0]?.value || ""}
                addLabel="Add new image type…"
                newPlaceholder="E01 / AFF4"
              />
              <Field label="Image size">
                <TextInput name="imageSize" placeholder="e.g. 512 GB" />
              </Field>
              <Field label="Imaged by">
                <TextInput name="imagedBy" defaultValue={user.name} />
              </Field>
              <Field label="MD5 hash">
                <TextInput name="md5Hash" placeholder="MD5" />
              </Field>
              <Field label="SHA256 hash">
                <TextInput name="sha256Hash" placeholder="SHA256" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Image location (Synology / UNC / mapped drive path)">
                  <TextInput
                    name="imageLocation"
                    placeholder={`\\\\dfir-nas\\forensics\\${e.case.caseNumber}\\`}
                  />
                </Field>
              </div>
              <div>
                <Button type="submit">Save forensic image</Button>
              </div>
            </form>
          </ExpandableFormPanel>
        ) : null}
      </Card>

      <Card title="Photographs">
        <PhotoGallery
          photos={e.photos.map((p) => ({
            id: p.id,
            filename: p.filename,
            caption: p.caption,
          }))}
        />
        {isLab ? (
          <form
            action={async (fd) => {
              "use server";
              await uploadEvidencePhotoAction(decoded, fd);
            }}
            className="mt-4 grid gap-3 sm:grid-cols-2"
          >
            <Field label="Photo" required>
              <TextInput name="file" type="file" accept="image/*" required />
            </Field>
            <Field label="Caption">
              <TextInput name="caption" />
            </Field>
            <div>
              <Button type="submit">Upload photo</Button>
            </div>
          </form>
        ) : null}
      </Card>

      <Card title="Examinations">
        {e.submission ? (
          <p className="mb-2 text-xs text-slate-500">Submission: {e.submission.label}</p>
        ) : null}
        <ul className="space-y-2 text-sm">
          {e.examinations.map((ex) => (
            <li key={ex.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2">
              <div>
                <Link
                  href={`/evidence/${e.evidenceNumber}/exams/${ex.id}`}
                  className="font-medium text-teal-900 underline"
                >
                  {ex.title}
                </Link>
                <p className="text-slate-600">
                  {fmtDate(ex.examDate)}
                  {ex.primaryExaminer ? ` · ${ex.primaryExaminer.name}` : ""}
                  {ex.examType ? ` · ${ex.examType}` : ""}
                </p>
              </div>
              <Link
                href={`/evidence/${e.evidenceNumber}/exams/${ex.id}`}
                className="text-sm text-teal-800 underline"
              >
                Open
              </Link>
            </li>
          ))}
          {e.examinations.length === 0 ? (
            <li className="text-slate-500">No examinations yet.</li>
          ) : null}
        </ul>
        {isLab ? (
          <ExpandableFormPanel
            className="mt-4"
            buttonLabel="New examination"
            title="New examination"
          >
            <form
              action={async (fd) => {
                "use server";
                await createExaminationAction(decoded, fd);
              }}
              className="grid gap-3 sm:grid-cols-2"
            >
              <Field label="Title">
                <TextInput
                  name="title"
                  placeholder={`Exam ${e.examinations.length + 1}`}
                  defaultValue={`Exam ${e.examinations.length + 1}`}
                />
              </Field>
              <Field label="Exam date">
                <TextInput
                  name="examDate"
                  type="datetime-local"
                  defaultValue={new Date().toISOString().slice(0, 16)}
                />
              </Field>
              <Field label="Location">
                <TextInput name="location" />
              </Field>
              <Field label="Exam type">
                <TextInput name="examType" placeholder="Computer / Mobile / Cloud…" />
              </Field>
              <Field label="Authority">
                <TextInput name="authority" />
              </Field>
              <Field label="Primary examiner">
                <Select name="primaryExaminerId" defaultValue={user.id}>
                  {examiners.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Synopsis">
                  <TextArea name="synopsis" rows={3} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <p className="mb-2 text-sm font-medium text-slate-700">Connected tools</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {catalog.slice(0, 40).map((item) => (
                    <label key={item.id} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name="catalogItemId"
                        value={item.id}
                        className="mt-1 size-4"
                      />
                      <span>
                        {item.name}
                        <span className="text-slate-500">
                          {" "}
                          · {item.kind === CatalogItemKind.SOFTWARE ? "SW" : "HW"}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <Button type="submit">Create examination</Button>
              </div>
            </form>
          </ExpandableFormPanel>
        ) : null}
      </Card>

      <Card title="Contemporaneous notes">
        <ul className="space-y-3">
          {e.notes.map((n) => (
            <li key={n.id} className="rounded border border-slate-100 px-3 py-2 text-sm">
              <div className="text-xs text-slate-500">
                {fmtDate(n.createdAt)} · {n.createdBy.name}
                {n.action ? ` · ${n.action}` : ""}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">{n.body}</p>
            </li>
          ))}
          {e.notes.length === 0 ? (
            <li className="text-sm text-slate-500">No notes yet.</li>
          ) : null}
        </ul>
        {isLab ? (
          <NoteComposer
            templates={noteTemplates}
            action={async (fd) => {
              "use server";
              await addEvidenceNoteAction(decoded, fd);
            }}
          />
        ) : null}
      </Card>

      <Card title="Chain of custody">
        <p className="mb-3 text-sm text-slate-600">
          Internal movements for this item. Use <strong>Movement</strong> to add an entry, or open
          the case Evidence <strong>Log</strong> for the combined case log.
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Object</th>
                <th className="py-2 pr-3">Released by</th>
                <th className="py-2 pr-3">Received by</th>
                <th className="py-2 pr-3">Location / purpose</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {e.custodyEvents.map((ev) => (
                <tr key={ev.id} className="border-t border-slate-100 align-top">
                  <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(ev.eventDate)}</td>
                  <td className="py-2 pr-3">{ev.objectType === "IMAGE" ? "Image" : "Item"}</td>
                  <td className="py-2 pr-3">{ev.releasedBy}</td>
                  <td className="py-2 pr-3">{ev.receivedBy}</td>
                  <td className="py-2 pr-3">{ev.locationPurpose}</td>
                  <td className="py-2 text-slate-600">{ev.notes || "—"}</td>
                </tr>
              ))}
              {e.custodyEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-slate-500">
                    No custody movements logged.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
