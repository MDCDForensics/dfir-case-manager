"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase } from "@/lib/access";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/session";

function parseDate(v: FormDataEntryValue | null) {
  if (!v) return new Date();
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export async function createExaminationAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true, examinations: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  const title =
    String(formData.get("title") || "").trim() ||
    `Exam ${evidence.examinations.length + 1}`;
  const toolIds = formData.getAll("catalogItemId").map(String).filter(Boolean);

  const exam = await prisma.examination.create({
    data: {
      evidenceId: evidence.id,
      title,
      examDate: parseDate(formData.get("examDate")),
      location: String(formData.get("location") || "") || null,
      examType: String(formData.get("examType") || "") || null,
      authority: String(formData.get("authority") || "") || null,
      synopsis: String(formData.get("synopsis") || "") || null,
      deviceSpecs: String(formData.get("deviceSpecs") || "") || null,
      notableData: formData.get("notableData") === "on",
      otherOffenses: formData.get("otherOffenses") === "on",
      primaryExaminerId: String(formData.get("primaryExaminerId") || user.id) || user.id,
      createdById: user.id,
      tools: toolIds.length
        ? { create: toolIds.map((catalogItemId) => ({ catalogItemId })) }
        : undefined,
    },
  });

  await audit("exam.create", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: `${evidenceNumber} · ${exam.title}`,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
  redirect(`/evidence/${evidenceNumber}/exams/${exam.id}`);
}

export async function updateExaminationAction(examId: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const exam = await prisma.examination.findUnique({
    where: { id: examId },
    include: { evidence: { include: { case: true } } },
  });
  if (!exam) throw new Error("Examination not found");

  const toolIds = formData.getAll("catalogItemId").map(String).filter(Boolean);
  await prisma.$transaction([
    prisma.examinationTool.deleteMany({ where: { examinationId: examId } }),
    prisma.examination.update({
      where: { id: examId },
      data: {
        title: String(formData.get("title") || exam.title).trim() || exam.title,
        examDate: parseDate(formData.get("examDate")),
        location: String(formData.get("location") || "") || null,
        examType: String(formData.get("examType") || "") || null,
        authority: String(formData.get("authority") || "") || null,
        synopsis: String(formData.get("synopsis") || "") || null,
        deviceSpecs: String(formData.get("deviceSpecs") || "") || null,
        notableData: formData.get("notableData") === "on",
        otherOffenses: formData.get("otherOffenses") === "on",
        primaryExaminerId: String(formData.get("primaryExaminerId") || "") || null,
        tools: toolIds.length
          ? { create: toolIds.map((catalogItemId) => ({ catalogItemId })) }
          : undefined,
      },
    }),
  ]);

  await audit("exam.update", {
    userId: user.id,
    caseId: exam.evidence.caseId,
    detail: exam.title,
  });
  revalidatePath(`/evidence/${exam.evidence.evidenceNumber}/exams/${examId}`);
  revalidatePath(`/evidence/${exam.evidence.evidenceNumber}`);
  redirect(`/evidence/${exam.evidence.evidenceNumber}/exams/${examId}`);
}

export async function addExamNoteAction(examId: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const exam = await prisma.examination.findUnique({
    where: { id: examId },
    include: { evidence: { include: { case: true } } },
  });
  if (!exam) throw new Error("Examination not found");
  const body = String(formData.get("body") || "").trim();
  if (!body) throw new Error("Note body required");

  await prisma.examNote.create({
    data: {
      examinationId: examId,
      action: String(formData.get("action") || "") || null,
      body,
      createdById: user.id,
    },
  });
  await audit("exam.note", {
    userId: user.id,
    caseId: exam.evidence.caseId,
    detail: exam.title,
  });
  revalidatePath(`/evidence/${exam.evidence.evidenceNumber}/exams/${examId}`);
}

export async function deleteExaminationAction(examId: string) {
  const user = await requireUser();
  if (user.role !== Role.SYSTEM_ADMIN) throw new AuthError("Forbidden");
  const exam = await prisma.examination.findUnique({
    where: { id: examId },
    include: { evidence: { include: { case: true } } },
  });
  if (!exam) return;
  await prisma.examination.delete({ where: { id: examId } });
  await audit("exam.delete", {
    userId: user.id,
    caseId: exam.evidence.caseId,
    detail: exam.title,
  });
  revalidatePath(`/evidence/${exam.evidence.evidenceNumber}`);
  redirect(`/evidence/${exam.evidence.evidenceNumber}`);
}
