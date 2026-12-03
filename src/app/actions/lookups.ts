"use server";

import { LookupKind, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/session";

function revalidateLookups() {
  revalidatePath("/admin");
  revalidatePath("/admin/lookups");
  revalidatePath("/cases");
  revalidatePath("/evidence");
  revalidatePath("/cases/new");
}

export async function addLookupOptionAction(formData: FormData) {
  const user = await requireRoles(
    Role.SYSTEM_ADMIN,
    Role.INTAKE_ADMIN,
    Role.EXAMINER
  );
  const kind = String(formData.get("kind") || "") as LookupKind;
  const value = String(formData.get("value") || "").trim();
  if (!value) throw new Error("Value required");
  if (!Object.values(LookupKind).includes(kind)) throw new Error("Invalid kind");

  await prisma.lookupOption.upsert({
    where: { kind_value: { kind, value } },
    create: { kind, value },
    update: { active: true },
  });
  await audit("lookup.create", { userId: user.id, detail: `${kind}:${value}` });
  revalidateLookups();
}

export async function deactivateLookupOptionAction(id: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await prisma.lookupOption.update({ where: { id }, data: { active: false } });
  await audit("lookup.deactivate", { userId: user.id, detail: id });
  revalidateLookups();
}

export async function createLockerLocationAction(formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN, Role.EXAMINER);
  const name = String(formData.get("name") || "").trim();
  if (!name) throw new Error("Locker name required");
  await prisma.evidenceLocation.upsert({
    where: { name },
    create: { name },
    update: { active: true },
  });
  await audit("locker.create", { userId: user.id, detail: name });
  revalidateLookups();
}

export async function renameLockerLocationAction(id: string, formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const name = String(formData.get("name") || "").trim();
  if (!name) throw new Error("Locker name required");
  await prisma.evidenceLocation.update({ where: { id }, data: { name } });
  await audit("locker.rename", { userId: user.id, detail: `${id}:${name}` });
  revalidateLookups();
}

export async function deactivateLockerLocationAction(id: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await prisma.evidenceLocation.update({ where: { id }, data: { active: false } });
  await audit("locker.deactivate", { userId: user.id, detail: id });
  revalidateLookups();
}
