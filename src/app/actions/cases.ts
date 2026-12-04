"use server";

import {
  AttachmentKind,
  CaseStatus,
  LookupKind,
  Role,
  TaskStatus,
  TaskType,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase, canPeerReview, canViewCase, isLabUser } from "@/lib/access";
import { audit } from "@/lib/audit";
import { REVIEW_TASKS, TASK_ORDER } from "@/lib/constants";
import {
  getIntakeFormSchema,
  isBuiltinCaseKey,
  readCustomFields,
} from "@/lib/form-schema";
import { nextCaseNumber } from "@/lib/ids";
import { resolveLookupValue } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRoles, requireUser } from "@/lib/session";
import { saveUpload } from "@/lib/uploads";

function parseDate(v: FormDataEntryValue | null) {
  if (!v) return null;
  const s = String(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function collectIntakeFromForm(formData: FormData) {
  const schema = await getIntakeFormSchema();
  const customFields: Record<string, string> = {};

  for (const section of schema) {
    for (const field of section.fields) {
      if (!field.enabled) continue;
      if (field.fieldKey === "caseType" || field.fieldKey === "urgent") continue;
      if (field.fieldType === "checkbox") {
        const on = formData.get(field.fieldKey) === "on";
        if (!isBuiltinCaseKey(field.fieldKey)) {
          customFields[field.fieldKey] = on ? "true" : "false";
        }
        continue;
      }
      const raw = String(formData.get(field.fieldKey) || "").trim();
      if (field.required && !raw && isBuiltinCaseKey(field.fieldKey) === false) {
        throw new Error(`${field.label} is required`);
      }
      if (field.required && !raw && isBuiltinCaseKey(field.fieldKey)) {
        // built-ins validated below / by HTML required
      }
      if (!isBuiltinCaseKey(field.fieldKey)) {
        customFields[field.fieldKey] = raw;
      }
    }
  }

  return {
    requestorName: String(formData.get("requestorName") || "").trim(),
    requestorPhone: String(formData.get("requestorPhone") || "") || null,
    requestorEmail: String(formData.get("requestorEmail") || "").trim(),
    requestorAddress: String(formData.get("requestorAddress") || "") || null,
    incidentDate: parseDate(formData.get("incidentDate")),
    organization: String(formData.get("organization") || "") || null,
    division: String(formData.get("division") || "") || null,
    subjectName: String(formData.get("subjectName") || "") || null,
    subjectEmployeeId: String(formData.get("subjectEmployeeId") || "") || null,
    subjectWorkLocation: String(formData.get("subjectWorkLocation") || "") || null,
    subjectBu: String(formData.get("subjectBu") || "") || null,
    subjectRole: String(formData.get("subjectRole") || "") || null,
    sensitiveDataExpected: String(formData.get("sensitiveDataExpected") || "") || null,
    synopsis: String(formData.get("synopsis") || "").trim(),
    questions: String(formData.get("questions") || "") || null,
    customFields,
  };
}

async function saveCaseAttachments(
  caseId: string,
  caseNumber: string,
  userId: string,
  formData: FormData
) {
  const files = [
    ...formData.getAll("attachment"),
    ...formData.getAll("file"),
  ].filter((f): f is File => f instanceof File && f.size > 0);
  const note = String(formData.get("note") || formData.get("attachmentNote") || "").trim() || null;
  const kind = (String(formData.get("kind") || formData.get("attachmentKind") || "OTHER") ||
    "OTHER") as AttachmentKind;
  const submitterVisible =
    kind === AttachmentKind.REPORT || formData.get("submitterVisible") === "on";

  for (const file of files) {
    const saved = await saveUpload(file, caseNumber);
    await prisma.attachment.create({
      data: {
        caseId,
        filename: saved.filename,
        storedName: saved.storedName,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        sha256Hash: saved.sha256Hash,
        note,
        kind,
        submitterVisible,
        uploadedById: userId,
      },
    });
  }
}

export async function createCaseAction(formData: FormData) {
  const user = await requireUser();
  if (
    user.role !== Role.SUBMITTER &&
    user.role !== Role.INTAKE_ADMIN &&
    user.role !== Role.SYSTEM_ADMIN
  ) {
    throw new AuthError("Forbidden");
  }

  const caseType = await resolveLookupValue(
    LookupKind.CASE_TYPE,
    String(formData.get("caseType") || ""),
    String(formData.get("newCaseType") || "")
  );
  const urgent = formData.get("urgent") === "on" || formData.get("urgent") === "true";
  const caseNumber = await nextCaseNumber();
  const intake = await collectIntakeFromForm(formData);
  if (!intake.requestorName || !intake.requestorEmail || !intake.synopsis) {
    throw new Error("Required intake fields are missing");
  }

  const created = await prisma.case.create({
    data: {
      caseNumber,
      caseType,
      urgent,
      requestorName: intake.requestorName,
      requestorPhone: intake.requestorPhone,
      requestorEmail: intake.requestorEmail,
      requestorAddress: intake.requestorAddress,
      incidentDate: intake.incidentDate,
      organization: intake.organization,
      division: intake.division,
      subjectName: intake.subjectName,
      subjectEmployeeId: intake.subjectEmployeeId,
      subjectWorkLocation: intake.subjectWorkLocation,
      subjectBu: intake.subjectBu,
      subjectRole: intake.subjectRole,
      sensitiveDataExpected: intake.sensitiveDataExpected,
      synopsis: intake.synopsis,
      questions: intake.questions,
      customFields: intake.customFields,
      createdById: user.id,
      tasks: {
        create: TASK_ORDER.map((type, idx) => ({
          type,
          sortOrder: idx + 1,
          status: TaskStatus.PENDING,
        })),
      },
    },
  });

  await saveCaseAttachments(created.id, created.caseNumber, user.id, formData);

  await audit("case.create", {
    userId: user.id,
    caseId: created.id,
    detail: created.caseNumber,
  });

  revalidatePath("/dashboard");
  revalidatePath("/cases");
  redirect(`/cases/${created.caseNumber}`);
}

export async function updateCaseDetailsAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c) throw new Error("Case not found");
  const canEdit =
    canEditLabCase(user) ||
    (user.role === Role.SUBMITTER && c.createdById === user.id && c.status === CaseStatus.SUBMITTED);
  if (!canEdit) throw new AuthError("Forbidden");

  const caseType = await resolveLookupValue(
    LookupKind.CASE_TYPE,
    String(formData.get("caseType") || c.caseType),
    String(formData.get("newCaseType") || "")
  );

  const intake = await collectIntakeFromForm(formData);
  const mergedCustom = {
    ...readCustomFields(c.customFields),
    ...intake.customFields,
  };
  await prisma.case.update({
    where: { id: c.id },
    data: {
      caseType,
      urgent: formData.get("urgent") === "on" || formData.get("urgent") === "true",
      requestorName: intake.requestorName,
      requestorPhone: intake.requestorPhone,
      requestorEmail: intake.requestorEmail,
      requestorAddress: intake.requestorAddress,
      incidentDate: intake.incidentDate,
      organization: intake.organization,
      division: intake.division,
      subjectName: intake.subjectName,
      subjectEmployeeId: intake.subjectEmployeeId,
      subjectWorkLocation: intake.subjectWorkLocation,
      subjectBu: intake.subjectBu,
      subjectRole: intake.subjectRole,
      sensitiveDataExpected: intake.sensitiveDataExpected,
      synopsis: intake.synopsis,
      questions: intake.questions,
      customFields: mergedCustom,
    },
  });
  await audit("case.update", { userId: user.id, caseId: c.id, detail: caseNumber });
  revalidatePath(`/cases/${caseNumber}`);
  revalidatePath("/cases");
  revalidatePath("/dashboard");
  redirect(`/cases/${caseNumber}`);
}

export async function assignCaseToMeAction(caseNumber: string) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN);
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c) throw new Error("Case not found");
  if (c.assignedToId && c.assignedToId !== user.id) {
    throw new Error("Case already assigned");
  }

  await prisma.case.update({
    where: { id: c.id },
    data: {
      assignedToId: user.id,
      status: c.status === CaseStatus.SUBMITTED ? CaseStatus.ASSIGNED : c.status,
    },
  });
  await audit("case.assign", { userId: user.id, caseId: c.id });
  revalidatePath(`/cases/${caseNumber}`);
  revalidatePath("/dashboard");
}

export async function updateCaseStatusAction(caseNumber: string, status: CaseStatus) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { tasks: true },
  });
  if (!c) throw new Error("Case not found");

  if (status === CaseStatus.CLOSED) {
    const tech = c.tasks.find((t) => t.type === TaskType.TECHNICAL_REVIEW);
    const admin = c.tasks.find((t) => t.type === TaskType.ADMIN_REVIEW);
    if (tech?.status !== TaskStatus.COMPLETED || admin?.status !== TaskStatus.COMPLETED) {
      throw new Error("Technical and Admin Review must be completed before closing");
    }
  }

  await prisma.case.update({
    where: { id: c.id },
    data: {
      status,
      closedAt: status === CaseStatus.CLOSED ? new Date() : null,
    },
  });
  await audit("case.status", {
    userId: user.id,
    caseId: c.id,
    detail: status,
  });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function startTaskAction(caseNumber: string, taskType: TaskType, formData?: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({ where: { caseNumber }, include: { tasks: true } });
  if (!c) throw new Error("Case not found");

  const startedAt = parseDate(formData?.get("startedAt") ?? null) || new Date();
  await prisma.caseTask.update({
    where: { caseId_type: { caseId: c.id, type: taskType } },
    data: {
      status: TaskStatus.IN_PROGRESS,
      startedAt,
    },
  });

  if (c.status === CaseStatus.ASSIGNED || c.status === CaseStatus.SUBMITTED) {
    await prisma.case.update({
      where: { id: c.id },
      data: { status: CaseStatus.IN_PROGRESS },
    });
  }

  await audit("task.start", { userId: user.id, caseId: c.id, detail: taskType });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function completeTaskAction(caseNumber: string, taskType: TaskType, formData?: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");

  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { tasks: true },
  });
  if (!c) throw new Error("Case not found");

  if (REVIEW_TASKS.includes(taskType)) {
    if (!canPeerReview(user, c.assignedToId)) {
      throw new Error("Peer review required: you cannot review your own case");
    }
  }

  const existing = c.tasks.find((t) => t.type === taskType);
  const startedAt =
    parseDate(formData?.get("startedAt") ?? null) || existing?.startedAt || new Date();
  const completedAt = parseDate(formData?.get("completedAt") ?? null) || new Date();
  const notes = formData ? String(formData.get("notes") || "") || null : null;

  await prisma.caseTask.update({
    where: { caseId_type: { caseId: c.id, type: taskType } },
    data: {
      status: TaskStatus.COMPLETED,
      startedAt,
      completedAt,
      completedById: user.id,
      notes,
    },
  });

  let nextStatus = c.status;
  if (taskType === TaskType.REPORT) nextStatus = CaseStatus.REVIEW;
  else if (c.status === CaseStatus.ASSIGNED) nextStatus = CaseStatus.IN_PROGRESS;
  else if (taskType === TaskType.ADMIN_REVIEW) nextStatus = CaseStatus.REVIEW;

  if (nextStatus !== c.status) {
    await prisma.case.update({ where: { id: c.id }, data: { status: nextStatus } });
  }

  await audit("task.complete", {
    userId: user.id,
    caseId: c.id,
    detail: taskType,
  });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function uploadAttachmentAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c || !canViewCase(user, c)) throw new AuthError("Forbidden");
  const mayUpload =
    canEditLabCase(user) ||
    (user.role === Role.SUBMITTER && c.createdById === user.id);
  if (!mayUpload) throw new AuthError("Forbidden");

  await saveCaseAttachments(c.id, caseNumber, user.id, formData);

  await audit("attachment.upload", {
    userId: user.id,
    caseId: c.id,
  });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function updateAttachmentNoteAction(attachmentId: string, formData: FormData) {
  const user = await requireUser();
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: { case: true },
  });
  if (!attachment || !canViewCase(user, attachment.case)) throw new AuthError("Forbidden");
  const mayEdit =
    canEditLabCase(user) ||
    (user.role === Role.SUBMITTER && attachment.case.createdById === user.id);
  if (!mayEdit) throw new AuthError("Forbidden");

  await prisma.attachment.update({
    where: { id: attachmentId },
    data: { note: String(formData.get("note") || "").trim() || null },
  });
  await audit("attachment.note", {
    userId: user.id,
    caseId: attachment.caseId,
    detail: attachment.filename,
  });
  revalidatePath(`/cases/${attachment.case.caseNumber}`);
}

export async function toggleUrgentAction(caseNumber: string) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c) throw new Error("Case not found");
  await prisma.case.update({
    where: { id: c.id },
    data: { urgent: !c.urgent },
  });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function assertCaseAccess(caseNumber: string) {
  const user = await requireUser();
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: {
      assignedTo: true,
      createdBy: true,
      evidence: {
        include: {
          location: true,
          submission: true,
          examinations: { select: { id: true, title: true } },
          custodyEvents: { orderBy: { eventDate: "asc" }, include: { createdBy: true } },
        },
        orderBy: { itemSeq: "asc" },
      },
      tasks: { orderBy: { sortOrder: "asc" }, include: { completedBy: true } },
      attachments: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
      caseNotes: {
        orderBy: { createdAt: "desc" },
        include: { createdBy: true },
        take: 50,
      },
      submissions: { orderBy: { receivedAt: "desc" }, include: { createdBy: true } },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        include: { user: true },
        take: 40,
      },
    },
  });
  if (!c || !canViewCase(user, c)) return null;

  if (user.role === Role.SUBMITTER) {
    c.attachments = c.attachments.filter(
      (a) => a.submitterVisible || a.kind === "REPORT" || a.uploadedById === user.id
    );
    c.caseNotes = c.caseNotes.filter((n) => !n.privileged);
  }

  return { user, case: c, isLab: isLabUser(user) };
}
