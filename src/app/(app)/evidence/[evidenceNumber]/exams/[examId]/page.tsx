import Link from "next/link";
import { CatalogItemKind, Role } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  addExamNoteAction,
  deleteExaminationAction,
  updateExaminationAction,
} from "@/app/actions/exams";
import { assertEvidenceAccess } from "@/app/actions/evidence";
import { Button, Card, Field, Select, TextArea, TextInput } from "@/components/Field";
import { NoteComposer } from "@/components/NoteComposer";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function ExaminationPage({
  params,
  searchParams,
}: {
  params: Promise<{ evidenceNumber: string; examId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { evidenceNumber, examId } = await params;
  const sp = await searchParams;
  const decoded = decodeURIComponent(evidenceNumber);
  const access = await assertEvidenceAccess(decoded);
  if (!access) notFound();
  const { user, evidence: e, isLab } = access;

  const exam = await prisma.examination.findFirst({
    where: { id: examId, evidenceId: e.id },
    include: {
      primaryExaminer: true,
      createdBy: true,
      tools: { include: { catalogItem: true } },
      notes: { orderBy: { createdAt: "desc" }, include: { createdBy: true } },
    },
  });
  if (!exam) notFound();

  const editing = isLab && sp.edit === "1";
  const [catalog, examiners, templates] = await Promise.all([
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
    prisma.noteTemplate.findMany({
      where: { active: true, scope: "EXAM" },
      orderBy: { name: "asc" },
    }),
  ]);

  const selectedTools = new Set(exam.tools.map((t) => t.catalogItemId));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            <Link href={`/evidence/${e.evidenceNumber}`} className="underline">
              {e.evidenceNumber}
            </Link>{" "}
            / Examination
          </p>
          <h1 className="font-display text-3xl">{exam.title}</h1>
          <p className="text-slate-600">
            {fmtDate(exam.examDate)}
            {exam.primaryExaminer ? ` · ${exam.primaryExaminer.name}` : ""}
            {exam.examType ? ` · ${exam.examType}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isLab && !editing ? (
            <Link
              href={`/evidence/${e.evidenceNumber}/exams/${exam.id}?edit=1`}
              className="rounded bg-teal-800 px-3 py-2 text-sm font-medium text-white"
            >
              Edit exam
            </Link>
          ) : null}
          {editing ? (
            <Link
              href={`/evidence/${e.evidenceNumber}/exams/${exam.id}`}
              className="rounded border px-3 py-2 text-sm"
            >
              Cancel
            </Link>
          ) : null}
          {user.role === Role.SYSTEM_ADMIN ? (
            <form
              action={async () => {
                "use server";
                await deleteExaminationAction(exam.id);
              }}
            >
              <Button type="submit" variant="danger">
                Delete exam
              </Button>
            </form>
          ) : null}
        </div>
      </div>

      {editing ? (
        <form
          action={async (fd) => {
            "use server";
            await updateExaminationAction(exam.id, fd);
          }}
          className="space-y-4"
        >
          <Card title="Examination details">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" required>
                <TextInput name="title" required defaultValue={exam.title} />
              </Field>
              <Field label="Exam date">
                <TextInput
                  name="examDate"
                  type="datetime-local"
                  defaultValue={exam.examDate.toISOString().slice(0, 16)}
                />
              </Field>
              <Field label="Location">
                <TextInput name="location" defaultValue={exam.location || ""} />
              </Field>
              <Field label="Exam type">
                <TextInput name="examType" defaultValue={exam.examType || ""} />
              </Field>
              <Field label="Examination authority">
                <TextInput name="authority" defaultValue={exam.authority || ""} />
              </Field>
              <Field label="Primary examiner">
                <Select name="primaryExaminerId" defaultValue={exam.primaryExaminerId || user.id}>
                  {examiners.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="notableData"
                  className="size-4"
                  defaultChecked={exam.notableData}
                />
                Notable data identified
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="otherOffenses"
                  className="size-4"
                  defaultChecked={exam.otherOffenses}
                />
                Other offenses identified
              </label>
              <div className="sm:col-span-2">
                <Field label="Synopsis">
                  <TextArea name="synopsis" rows={5} defaultValue={exam.synopsis || ""} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Device specifications / sub-items">
                  <TextArea
                    name="deviceSpecs"
                    rows={4}
                    defaultValue={exam.deviceSpecs || ""}
                    placeholder="Storage, capacities, discovered media…"
                  />
                </Field>
              </div>
            </div>
          </Card>
          <Card title="Connected lab tools">
            <div className="grid gap-2 sm:grid-cols-2">
              {catalog.map((item) => (
                <label key={item.id} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="catalogItemId"
                    value={item.id}
                    className="mt-1 size-4"
                    defaultChecked={selectedTools.has(item.id)}
                  />
                  <span>
                    <span className="font-medium">{item.name}</span>
                    <span className="text-slate-500">
                      {" "}
                      · {item.kind === CatalogItemKind.SOFTWARE ? "Software" : "Hardware"}
                      {item.version ? ` · ${item.version}` : ""}
                    </span>
                  </span>
                </label>
              ))}
              {catalog.length === 0 ? (
                <p className="text-sm text-slate-500 sm:col-span-2">
                  No active catalog items. Add tools under Tools → Catalog.
                </p>
              ) : null}
            </div>
          </Card>
          <Button type="submit">Save examination</Button>
        </form>
      ) : (
        <>
          <Card title="Overview">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Location</dt>
                <dd>{exam.location || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Authority</dt>
                <dd>{exam.authority || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Notable data</dt>
                <dd>{exam.notableData ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Other offenses</dt>
                <dd>{exam.otherOffenses ? "Yes" : "No"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Synopsis</dt>
                <dd className="whitespace-pre-wrap">{exam.synopsis || "—"}</dd>
              </div>
              {exam.deviceSpecs ? (
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Device specifications</dt>
                  <dd className="whitespace-pre-wrap">{exam.deviceSpecs}</dd>
                </div>
              ) : null}
            </dl>
          </Card>
          <Card title="Connected tools">
            <ul className="space-y-1 text-sm">
              {exam.tools.map((t) => (
                <li key={t.catalogItemId}>
                  {t.catalogItem.name}
                  <span className="text-slate-500">
                    {" "}
                    · {t.catalogItem.kind === CatalogItemKind.SOFTWARE ? "Software" : "Hardware"}
                    {t.catalogItem.version ? ` · ${t.catalogItem.version}` : ""}
                  </span>
                </li>
              ))}
              {exam.tools.length === 0 ? (
                <li className="text-slate-500">No tools linked.</li>
              ) : null}
            </ul>
          </Card>
        </>
      )}

      <Card title="Contemporaneous notes">
        <ul className="space-y-3">
          {exam.notes.map((n) => (
            <li key={n.id} className="rounded border border-slate-100 px-3 py-2 text-sm">
              <div className="text-xs text-slate-500">
                {fmtDate(n.createdAt)} · {n.createdBy.name}
                {n.action ? ` · ${n.action}` : ""}
              </div>
              <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
            </li>
          ))}
          {exam.notes.length === 0 ? (
            <li className="text-sm text-slate-500">No exam notes yet.</li>
          ) : null}
        </ul>
        {isLab ? (
          <NoteComposer
            templates={templates}
            action={async (fd) => {
              "use server";
              await addExamNoteAction(exam.id, fd);
            }}
          />
        ) : null}
      </Card>
    </div>
  );
}
