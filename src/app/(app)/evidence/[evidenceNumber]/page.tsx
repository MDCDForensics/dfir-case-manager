import Link from "next/link";
import { LookupKind, Role } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  addEvidenceCustodyAction,
  addEvidenceNoteAction,
  addForensicImageAction,
  assertEvidenceAccess,
  updateEvidenceAction,
  uploadEvidencePhotoAction,
} from "@/app/actions/evidence";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { PathLink } from "@/components/PathLink";
import { PhotoGallery } from "@/components/PhotoGallery";
import { SignaturePad } from "@/components/SignaturePad";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { listLookups } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";

export default async function EvidenceDetailPage({
  params,
}: {
  params: Promise<{ evidenceNumber: string }>;
}) {
  const { evidenceNumber } = await params;
  const decoded = decodeURIComponent(evidenceNumber);
  const access = await assertEvidenceAccess(decoded);
  if (!access) notFound();
  const { user, evidence: e, isLab } = access;

  const [locations, deviceTypes, imageTypes, cocPurposes, cocParties] = await Promise.all([
    prisma.evidenceLocation.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    listLookups(LookupKind.DEVICE_TYPE),
    listLookups(LookupKind.IMAGE_TYPE),
    listLookups(LookupKind.COC_PURPOSE),
    listLookups(LookupKind.COC_PARTY),
  ]);

  const partyOptions = [
    user.name,
    ...cocParties.map((p) => p.value),
  ].filter((v, i, a) => a.indexOf(v) === i);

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
          <Link
            href={`/cases/${e.case.caseNumber}/export`}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            Case PDF
          </Link>
        </div>
      </div>

      <Card title="Evidence details">
        {isLab ? (
          <form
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
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary">
                Save details
              </Button>
            </div>
          </form>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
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
          <form
            action={async (fd) => {
              "use server";
              await addForensicImageAction(decoded, fd);
            }}
            className="mt-4 grid gap-3 sm:grid-cols-2"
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
            <Field label="Image type">
              <Select name="imageType" defaultValue={imageTypes[0]?.value || ""}>
                <option value="">— Select —</option>
                {imageTypes.map((t) => (
                  <option key={t.id} value={t.value}>
                    {t.value}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Or add new image type">
              <TextInput name="newImageType" placeholder="E01 / AFF4" />
            </Field>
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
              <Button type="submit">Add forensic image</Button>
            </div>
          </form>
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

      <Card title="Notes">
        <ul className="space-y-3">
          {e.notes.map((n) => (
            <li key={n.id} className="rounded border border-slate-100 px-3 py-2 text-sm">
              <div className="text-xs text-slate-500">
                {fmtDate(n.createdAt)} · {n.createdBy.name}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">{n.body}</p>
            </li>
          ))}
          {e.notes.length === 0 ? (
            <li className="text-sm text-slate-500">No notes yet.</li>
          ) : null}
        </ul>
        {isLab ? (
          <form
            action={async (fd) => {
              "use server";
              await addEvidenceNoteAction(decoded, fd);
            }}
            className="mt-4 space-y-3"
          >
            <Field label="Add note" required>
              <TextArea name="body" required rows={3} />
            </Field>
            <Button type="submit">Save note</Button>
          </form>
        ) : null}
      </Card>

      <Card title="Internal chain of custody">
        <p className="mb-3 text-sm text-slate-600">
          Internal lab movements only. Each movement requires an electronic signature for the PDF.
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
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
                  <td className="py-2 pr-3">{ev.releasedBy}</td>
                  <td className="py-2 pr-3">{ev.receivedBy}</td>
                  <td className="py-2 pr-3">{ev.locationPurpose}</td>
                  <td className="py-2 text-slate-600">{ev.notes || "—"}</td>
                </tr>
              ))}
              {e.custodyEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-slate-500">
                    No internal custody movements logged.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {isLab && user.role !== Role.SUBMITTER ? (
          <form
            action={async (fd) => {
              "use server";
              await addEvidenceCustodyAction(decoded, fd);
            }}
            className="mt-4 space-y-3 border-t border-slate-100 pt-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Date" required>
                <TextInput
                  name="eventDate"
                  type="datetime-local"
                  required
                  defaultValue={new Date().toISOString().slice(0, 16)}
                />
              </Field>
              <Field label="Location / purpose" required>
                <Select name="locationPurpose" required defaultValue={cocPurposes[0]?.value || ""}>
                  {cocPurposes.map((p) => (
                    <option key={p.id} value={p.value}>
                      {p.value}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Or add new purpose">
                <TextInput name="newLocationPurpose" />
              </Field>
              <Field label="Released by" required>
                <Select name="releasedBy" required defaultValue={user.name}>
                  {partyOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Or add released by">
                <TextInput name="newReleasedBy" />
              </Field>
              <Field label="Received by" required>
                <Select name="receivedBy" required defaultValue={partyOptions[0] || ""}>
                  <option value="">— Select —</option>
                  {partyOptions.map((p) => (
                    <option key={`recv-${p}`} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Or add received by">
                <TextInput name="newReceivedBy" />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="markReturned" className="size-4" />
              Mark evidence as returned (out of lab)
            </label>
            <Field label="Notes">
              <TextArea name="notes" rows={2} />
            </Field>
            <SignaturePad required />
            <Button type="submit">Record internal movement</Button>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
