import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import {
  createNoteTemplateAction,
  deactivateNoteTemplateAction,
} from "@/app/actions/notes";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function NoteTemplatesPage() {
  const user = await requireUser();
  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.EXAMINER &&
    user.role !== Role.INTAKE_ADMIN
  ) {
    redirect("/dashboard");
  }

  const templates = await prisma.noteTemplate.findMany({
    where: { active: true },
    orderBy: [{ scope: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          <Link href="/admin" className="underline">
            Administration
          </Link>{" "}
          / Note templates
        </p>
        <h1 className="font-display text-3xl">Note templates</h1>
        <p className="text-slate-600">
          Reusable text blocks for case, evidence, and examination contemporaneous notes.
        </p>
      </div>

      <Card title="Add template">
        <form action={createNoteTemplateAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="Scope" required>
            <Select name="scope" required defaultValue="CASE">
              <option value="CASE">Case</option>
              <option value="EVIDENCE">Evidence</option>
              <option value="EXAM">Examination</option>
            </Select>
          </Field>
          <Field label="Name" required>
            <TextInput name="name" required placeholder="e.g. Standard imaging start" />
          </Field>
          <Field label="Default action">
            <TextInput name="action" placeholder="Optional brief action label" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Body" required>
              <TextArea name="body" required rows={5} />
            </Field>
          </div>
          <div>
            <Button type="submit">Add template</Button>
          </div>
        </form>
      </Card>

      <Card title="Active templates">
        <ul className="space-y-3 text-sm">
          {templates.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded border border-slate-100 px-3 py-2"
            >
              <div>
                <p className="font-medium">
                  {t.name}{" "}
                  <span className="text-xs font-normal text-slate-500">· {t.scope}</span>
                </p>
                {t.action ? <p className="text-xs text-slate-500">Action: {t.action}</p> : null}
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{t.body}</p>
              </div>
              {user.role === Role.SYSTEM_ADMIN ? (
                <form
                  action={async () => {
                    "use server";
                    await deactivateNoteTemplateAction(t.id);
                  }}
                >
                  <button type="submit" className="text-xs text-rose-700 underline">
                    Remove
                  </button>
                </form>
              ) : null}
            </li>
          ))}
          {templates.length === 0 ? (
            <li className="text-slate-500">No templates yet.</li>
          ) : null}
        </ul>
      </Card>
    </div>
  );
}
