import { LookupKind, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { createCaseAction } from "@/app/actions/cases";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { ATTACHMENT_KIND_LABELS } from "@/lib/constants";
import { listLookups } from "@/lib/lookups";
import { requireUser } from "@/lib/session";

export default async function NewCasePage() {
  const user = await requireUser();
  if (
    user.role !== Role.SUBMITTER &&
    user.role !== Role.INTAKE_ADMIN &&
    user.role !== Role.SYSTEM_ADMIN
  ) {
    redirect("/dashboard");
  }

  const caseTypes = await listLookups(LookupKind.CASE_TYPE);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl">New intake</h1>
        <p className="text-slate-600">
          Create the case first. Evidence items and chain of custody are added after the case
          exists. You can attach reports or Defender/CSV logs now.
        </p>
      </div>

      <form action={createCaseAction} className="space-y-6" encType="multipart/form-data">
        <Card title="Case details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Case type" required>
              <Select name="caseType" required defaultValue={caseTypes[0]?.value || ""}>
                {caseTypes.map((t) => (
                  <option key={t.id} value={t.value}>
                    {t.value}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Or add new case type">
              <TextInput name="newCaseType" placeholder="e.g. Insider Threat" />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm sm:col-span-2">
              <input type="checkbox" name="urgent" className="size-4" />
              <span className="font-medium text-slate-700">Mark as urgent</span>
            </label>
          </div>
        </Card>

        <Card title="Requestor information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required>
              <TextInput name="requestorName" required defaultValue={user.name} />
            </Field>
            <Field label="Phone">
              <TextInput name="requestorPhone" />
            </Field>
            <Field label="Email" required>
              <TextInput name="requestorEmail" type="email" required defaultValue={user.email} />
            </Field>
            <Field label="Address">
              <TextInput name="requestorAddress" />
            </Field>
            <Field label="Date of incident">
              <TextInput name="incidentDate" type="date" />
            </Field>
            <Field label="Organization">
              <TextInput name="organization" />
            </Field>
            <Field label="Division">
              <TextInput name="division" />
            </Field>
          </div>
        </Card>

        <Card title="Subject">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Subject name">
              <TextInput name="subjectName" />
            </Field>
            <Field label="Employee ID">
              <TextInput name="subjectEmployeeId" />
            </Field>
            <Field label="Work location">
              <TextInput name="subjectWorkLocation" />
            </Field>
            <Field label="Business unit">
              <TextInput name="subjectBu" />
            </Field>
            <Field label="Role">
              <TextInput name="subjectRole" />
            </Field>
            <Field label="Sensitive data expected">
              <TextInput name="sensitiveDataExpected" />
            </Field>
          </div>
        </Card>

        <Card title="Scope of examination">
          <div className="space-y-4">
            <Field label="Synopsis of known facts" required>
              <TextArea name="synopsis" required rows={4} />
            </Field>
            <Field label="Questions to be answered">
              <TextArea name="questions" rows={3} />
            </Field>
          </div>
        </Card>

        <Card title="Attachments (optional)">
          <p className="mb-3 text-sm text-slate-600">
            Attach reports, Defender exports, or CSV logs and identify what each file is.
          </p>
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid gap-3 rounded border border-slate-100 p-3 sm:grid-cols-2">
                <Field label={`File ${i + 1}`}>
                  <TextInput name="attachment" type="file" />
                </Field>
                <Field label="What is it?">
                  <Select name="attachmentKind" defaultValue={i === 0 ? "INTAKE" : "OTHER"}>
                    {Object.entries(ATTACHMENT_KIND_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit">Create case</Button>
        </div>
      </form>
    </div>
  );
}
