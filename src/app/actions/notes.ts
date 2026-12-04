"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canEditLabCase } from "@/lib/access";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRoles, requireUser } from "@/lib/session";

export async function addCaseNoteAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c) throw new Error("Case not found");
  const body = String(formData.get("body") || "").trim();
  if (!body) throw new Error("Note body required");

  await prisma.caseNote.create({
    data: {
      caseId: c.id,
      action: String(formData.get("action") || "") || null,
      body,
      privileged: formData.get("privileged") === "on",
      createdById: user.id,
    },
  });
  await audit("case.note", { userId: user.id, caseId: c.id, detail: caseNumber });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function addEvidenceNoteWithAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");
  const body = String(formData.get("body") || "").trim();
  if (!body) throw new Error("Note body required");

  await prisma.evidenceNote.create({
    data: {
      evidenceId: evidence.id,
      action: String(formData.get("action") || "") || null,
      body,
      createdById: user.id,
    },
  });
  await audit("evidence.note", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: evidenceNumber,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
}

export async function createNoteTemplateAction(formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN, Role.EXAMINER, Role.INTAKE_ADMIN);
  const name = String(formData.get("name") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const scope = String(formData.get("scope") || "CASE").toUpperCase();
  if (!name || !body) throw new Error("Name and body required");
  if (!["CASE", "EVIDENCE", "EXAM"].includes(scope)) throw new Error("Invalid scope");

  await prisma.noteTemplate.create({
    data: {
      name,
      body,
      scope,
      action: String(formData.get("action") || "") || null,
    },
  });
  await audit("note_template.create", { userId: user.id, detail: `${scope}:${name}` });
  revalidatePath("/admin/note-templates");
  revalidatePath("/cases");
  revalidatePath("/evidence");
}

export async function deactivateNoteTemplateAction(id: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await prisma.noteTemplate.update({ where: { id }, data: { active: false } });
  await audit("note_template.deactivate", { userId: user.id, detail: id });
  revalidatePath("/admin/note-templates");
}
