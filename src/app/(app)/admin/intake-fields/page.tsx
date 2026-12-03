import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import {
  addCustomFormFieldAction,
  removeCustomFormFieldAction,
  updateFormFieldAction,
  updateFormSectionAction,
} from "@/app/actions/form-fields";
import { Button, Card, Field, Select, TextInput } from "@/components/Field";
import { getIntakeFormSchema } from "@/lib/form-schema";
import { requireUser } from "@/lib/session";

export default async function IntakeFieldsAdminPage() {
  const user = await requireUser();
  if (user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sections = await getIntakeFormSchema();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          <Link href="/admin" className="underline">
            Administration
          </Link>{" "}
          / Intake fields
        </p>
        <h1 className="font-display text-3xl">Intake field labels</h1>
        <p className="text-slate-600">
          Rename section titles and field labels for New intake (for example Subject name → Suspect).
          Add custom fields that store with each case. Disable unused built-in fields instead of
          deleting them.
        </p>
      </div>

      {sections.map((section) => (
        <Card key={section.id} title={section.title}>
          <form
            action={async (fd) => {
              "use server";
              await updateFormSectionAction(section.id, fd);
            }}
            className="mb-4 flex flex-wrap items-end gap-2"
          >
            <div className="min-w-[220px] flex-1">
              <Field label="Section title">
                <TextInput name="title" required defaultValue={section.title} />
              </Field>
            </div>
            <Button type="submit" variant="secondary">
              Save section
            </Button>
          </form>

          <ul className="space-y-3">
            {section.fields.map((field) => (
              <li
                key={field.id}
                className="rounded border border-slate-100 bg-slate-50/80 px-3 py-3"
              >
                <form
                  action={async (fd) => {
                    "use server";
                    await updateFormFieldAction(field.id, fd);
                  }}
                  className="grid gap-2 sm:grid-cols-4"
                >
                  <Field label="Label">
                    <TextInput name="label" required defaultValue={field.label} />
                  </Field>
                  <Field label="Help text">
                    <TextInput name="helpText" defaultValue={field.helpText || ""} />
                  </Field>
                  <div className="flex flex-col justify-end gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="required"
                        className="size-4"
                        defaultChecked={field.required}
                      />
                      Required
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="enabled"
                        className="size-4"
                        defaultChecked={field.enabled}
                      />
                      Enabled
                    </label>
                    <span className="text-xs text-slate-500">
                      {field.builtin ? `Built-in · ${field.fieldKey}` : `Custom · ${field.fieldKey}`}
                    </span>
                  </div>
                  <div className="flex items-end gap-2">
                    <Button type="submit" variant="secondary">
                      Save
                    </Button>
                    {!field.builtin ? (
                      <button
                        formAction={async () => {
                          "use server";
                          await removeCustomFormFieldAction(field.id);
                        }}
                        className="rounded border border-rose-200 px-3 py-2 text-sm text-rose-700"
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                </form>
              </li>
            ))}
          </ul>

          <form
            action={addCustomFormFieldAction}
            className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4"
          >
            <input type="hidden" name="sectionId" value={section.id} />
            <Field label="Add custom field label" required>
              <TextInput name="label" required placeholder="e.g. Badge number" />
            </Field>
            <Field label="Type">
              <Select name="fieldType" defaultValue="text">
                <option value="text">Text</option>
                <option value="textarea">Long text</option>
                <option value="date">Date</option>
                <option value="email">Email</option>
                <option value="checkbox">Checkbox</option>
              </Select>
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" name="required" className="size-4" />
              Required
            </label>
            <div className="flex items-end">
              <Button type="submit">Add field</Button>
            </div>
          </form>
        </Card>
      ))}
    </div>
  );
}
