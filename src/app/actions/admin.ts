"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { hashPassword, validatePassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { createRollingBackup, restoreBackup } from "@/lib/backup";
import { prisma } from "@/lib/prisma";
import { setSetting } from "@/lib/settings";
import { requireRoles } from "@/lib/session";

export async function createUserAction(formData: FormData) {
  const actor = await requireRoles(Role.SYSTEM_ADMIN);
  const password = String(formData.get("password") || "");
  const pwError = validatePassword(password);
  if (pwError) {
    throw new Error(pwError);
  }

  const email = String(formData.get("email") || "").trim().toLowerCase();
  await prisma.user.create({
    data: {
      email,
      name: String(formData.get("name") || "").trim(),
      role: String(formData.get("role") || "SUBMITTER") as Role,
      passwordHash: await hashPassword(password),
    },
  });
  await audit("user.create", { userId: actor.id, detail: email });
  revalidatePath("/admin");
}

export async function deleteUserAction(userId: string) {
  const actor = await requireRoles(Role.SYSTEM_ADMIN);
  if (actor.id === userId) throw new Error("You cannot delete your own account");

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) throw new Error("User not found");

  const [casesCreated, casesAssigned, attachments, tests, custody, notes, photos, images] =
    await Promise.all([
      prisma.case.count({ where: { createdById: userId } }),
      prisma.case.count({ where: { assignedToId: userId } }),
      prisma.attachment.count({ where: { uploadedById: userId } }),
      prisma.entityTest.count({ where: { testedById: userId } }),
      prisma.custodyEvent.count({ where: { createdById: userId } }),
      prisma.evidenceNote.count({ where: { createdById: userId } }),
      prisma.evidencePhoto.count({ where: { uploadedById: userId } }),
      prisma.forensicImage.count({ where: { createdById: userId } }),
    ]);

  const linked =
    casesCreated +
    casesAssigned +
    attachments +
    tests +
    custody +
    notes +
    photos +
    images;

  if (linked > 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { active: false, lockedUntil: null, failedLogins: 0 },
    });
    await audit("user.deactivate", {
      userId: actor.id,
      detail: `${target.email} (has linked records; deactivated)`,
    });
  } else {
    await prisma.user.delete({ where: { id: userId } });
    await audit("user.delete", { userId: actor.id, detail: target.email });
  }
  revalidatePath("/admin");
}

export async function updateBaseUrlAction(formData: FormData) {
  const actor = await requireRoles(Role.SYSTEM_ADMIN);
  const url = String(formData.get("appBaseUrl") || "").trim().replace(/\/$/, "");
  await setSetting("APP_BASE_URL", url);
  await audit("settings.base_url", { userId: actor.id, detail: url });
  revalidatePath("/admin");
  revalidatePath("/cases");
}

export async function runBackupAction() {
  const actor = await requireRoles(Role.SYSTEM_ADMIN);
  const result = await createRollingBackup(14);
  await audit("backup.create", { userId: actor.id, detail: result.filename });
  revalidatePath("/admin");
  return result;
}

export async function restoreBackupAction(filename: string) {
  const actor = await requireRoles(Role.SYSTEM_ADMIN);
  const result = await restoreBackup(filename);
  await audit("backup.restore", { userId: actor.id, detail: result.filename });
  revalidatePath("/admin");
  revalidatePath("/cases");
  revalidatePath("/dashboard");
  revalidatePath("/evidence");
  return result;
}
