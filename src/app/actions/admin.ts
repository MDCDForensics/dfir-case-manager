"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { hashPassword, validatePassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { createRollingBackup } from "@/lib/backup";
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
