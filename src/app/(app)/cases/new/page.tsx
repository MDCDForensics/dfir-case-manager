import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { createCaseAction } from "@/app/actions/cases";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { CASE_TYPE_LABELS } from "@/lib/constants";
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl">New intake</h1>
        <p className="text-slate-600">
          Create the case first. Evidence items and chain of custody are added after the case
          exists.
        </p>
      </div>

      <form action={createCaseAction} className="space-y-6">
        <Card title="Case details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Case type" required>
              <Select name="caseType" required defaultValue="IP_THEFT">
                {Object.entries(CASE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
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

        <div className="flex justify-end gap-3">
          <Button type="submit">Create case</Button>
        </div>
      </form>
    </div>
  );
}
