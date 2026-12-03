import { LookupKind, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { createCaseAction } from "@/app/actions/cases";
import { Button, Card } from "@/components/Field";
import { FileUploadBox } from "@/components/FileUploadBox";
import { IntakeDocxImport } from "@/components/IntakeDocxImport";
import { IntakeFormFields } from "@/components/IntakeFormFields";
import { getIntakeFormSchema } from "@/lib/form-schema";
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

  const [caseTypes, sections] = await Promise.all([
    listLookups(LookupKind.CASE_TYPE),
    getIntakeFormSchema(),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl">New intake</h1>
        <p className="text-slate-600">
          Create the case first. Evidence items and chain of custody are added after the case
          exists. Field labels are configurable by System Admins under Intake fields.
        </p>
      </div>

      <IntakeDocxImport />

      <form
        id="intake-form"
        action={createCaseAction}
        className="space-y-6"
        encType="multipart/form-data"
      >
        <IntakeFormFields
          sections={sections}
          caseTypes={caseTypes.map((t) => ({ id: t.id, value: t.value }))}
          defaults={{ name: user.name, email: user.email }}
        />

        <Card title="Attachments (optional)">
          <FileUploadBox
            name="file"
            noteName="note"
            multiple
            label="Drop files here or click to browse"
          />
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit">Create case</Button>
        </div>
      </form>
    </div>
  );
}
