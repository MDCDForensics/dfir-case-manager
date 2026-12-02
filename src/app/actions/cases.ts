"use server";

import {
  AttachmentKind,
  CaseStatus,
  CaseType,
  CustodyEventType,
  EvidenceType,
  Role,
  TaskStatus,
  TaskType,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase, canPeerReview, canViewCase, isLabUser } from "@/lib/access";
import { audit } from "@/lib/audit";
import { REVIEW_TASKS, TASK_ORDER } from "@/lib/constants";
import { evidenceNumberFor, nextCaseNumber } from "@/lib/ids";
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

export async function createCaseAction(formData: FormData) {
  const user = await requireUser();
  if (
    user.role !== Role.SUBMITTER &&
    user.role !== Role.INTAKE_ADMIN &&
    user.role !== Role.SYSTEM_ADMIN
  ) {
    throw new AuthError("Forbidden");
  }

  const caseType = String(formData.get("caseType") || "OTHER") as CaseType;
  const urgent = formData.get("urgent") === "on" || formData.get("urgent") === "true";
  const caseNumber = await nextCaseNumber();

  const make = String(formData.get("make") || "") || null;
  const model = String(formData.get("model") || "") || null;
  const serialNumber = String(formData.get("serialNumber") || "") || null;
  const assetTag = String(formData.get("assetTag") || "") || null;
  const evidenceType = (String(formData.get("evidenceType") || "LAPTOP") as EvidenceType) ||
    EvidenceType.LAPTOP;

  const created = await prisma.$transaction(async (tx) => {
    const c = await tx.case.create({
      data: {
        caseNumber,
        caseType,
        urgent,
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
        sentByName: String(formData.get("sentByName") || "") || null,
        sentBySignature: String(formData.get("sentBySignature") || "") || null,
        sentDate: parseDate(formData.get("sentDate")),
        receivedByName: String(formData.get("receivedByName") || "") || null,
        receivedBySig: String(formData.get("receivedBySig") || "") || null,
        receivedDate: parseDate(formData.get("receivedDate")),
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

    const itemSeq = 1;
    await tx.evidence.create({
      data: {
        caseId: c.id,
        evidenceNumber: evidenceNumberFor(caseNumber, itemSeq),
        type: evidenceType,
        make,
        model,
        serialNumber,
        assetTag,
        itemSeq,
      },
    });

    return c;
  });

  await audit("case.create", {
    userId: user.id,
    caseId: created.id,
    detail: created.caseNumber,
  });

  revalidatePath("/dashboard");
  revalidatePath("/cases");
  redirect(`/cases/${created.caseNumber}`);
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

export async function completeTaskAction(caseNumber: string, taskType: TaskType, notes?: string) {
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

  await prisma.caseTask.update({
    where: { caseId_type: { caseId: c.id, type: taskType } },
    data: {
      status: TaskStatus.COMPLETED,
      completedAt: new Date(),
      completedById: user.id,
      notes: notes || null,
    },
  });

  // Auto-advance status heuristics
  let nextStatus = c.status;
  if (taskType === TaskType.REPORT) nextStatus = CaseStatus.REVIEW;
  else if (c.status === CaseStatus.ASSIGNED) nextStatus = CaseStatus.IN_PROGRESS;
  else if (
    taskType === TaskType.ADMIN_REVIEW &&
    c.tasks.find((t) => t.type === TaskType.TECHNICAL_REVIEW)?.status === TaskStatus.COMPLETED
  ) {
    // leave in REVIEW until explicit close, or auto-ready
    nextStatus = CaseStatus.REVIEW;
  }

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

export async function addEvidenceAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { evidence: true },
  });
  if (!c) throw new Error("Case not found");
  const itemSeq = c.evidence.length + 1;
  await prisma.evidence.create({
    data: {
      caseId: c.id,
      evidenceNumber: evidenceNumberFor(caseNumber, itemSeq),
      type: String(formData.get("type") || "OTHER") as EvidenceType,
      make: String(formData.get("make") || "") || null,
      model: String(formData.get("model") || "") || null,
      serialNumber: String(formData.get("serialNumber") || "") || null,
      assetTag: String(formData.get("assetTag") || "") || null,
      description: String(formData.get("description") || "") || null,
      itemSeq,
    },
  });
  await audit("evidence.add", { userId: user.id, caseId: c.id });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function addCustodyEventAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidenceId = String(formData.get("evidenceId") || "");
  const evidence = await prisma.evidence.findFirst({
    where: { id: evidenceId, case: { caseNumber } },
  });
  if (!evidence) throw new Error("Evidence not found");

  const signatureData = String(formData.get("signatureData") || "").trim();
  const signedByName = String(formData.get("signedByName") || user.name).trim();
  if (!signatureData) throw new Error("Electronic signature required");

  await prisma.custodyEvent.create({
    data: {
      evidenceId: evidence.id,
      eventType: String(formData.get("eventType") || "OTHER") as CustodyEventType,
      fromLocation: String(formData.get("fromLocation") || "") || null,
      toLocation: String(formData.get("toLocation") || "") || null,
      notes: String(formData.get("notes") || "") || null,
      signedByName,
      signatureData,
      createdById: user.id,
    },
  });
  await audit("custody.add", { userId: user.id, caseId: evidence.caseId });
  revalidatePath(`/cases/${caseNumber}`);
}

export async function uploadAttachmentAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  const c = await prisma.case.findUnique({ where: { caseNumber } });
  if (!c || !canViewCase(user, c)) throw new AuthError("Forbidden");
  if (user.role === Role.SUBMITTER) throw new AuthError("Forbidden");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("File required");
  const kind = (String(formData.get("kind") || "OTHER") as AttachmentKind) || AttachmentKind.OTHER;
  const submitterVisible =
    kind === AttachmentKind.REPORT || formData.get("submitterVisible") === "on";

  const saved = await saveUpload(file, caseNumber);
  await prisma.attachment.create({
    data: {
      caseId: c.id,
      filename: saved.filename,
      storedName: saved.storedName,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      kind,
      submitterVisible,
      uploadedById: user.id,
    },
  });
  await audit("attachment.upload", {
    userId: user.id,
    caseId: c.id,
    detail: saved.filename,
  });
  revalidatePath(`/cases/${caseNumber}`);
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
      evidence: { include: { custodyEvents: { orderBy: { createdAt: "asc" } } } },
      tasks: { orderBy: { sortOrder: "asc" }, include: { completedBy: true } },
      attachments: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!c || !canViewCase(user, c)) return null;

  // Filter attachments for submitters
  if (user.role === Role.SUBMITTER) {
    c.attachments = c.attachments.filter((a) => a.submitterVisible && a.kind === "REPORT");
  }

  return { user, case: c, isLab: isLabUser(user) };
}
