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
  if (!name) throw new Error("Location name required");
  const parentId = String(formData.get("parentId") || "").trim() || null;
  if (parentId) {
    const parent = await prisma.evidenceLocation.findUnique({ where: { id: parentId } });
    if (!parent || parent.parentId) {
      throw new Error("Slots must be added under a top-level category (e.g. Locker 1)");
    }
  }
  let storedName = name;
  if (parentId) {
    const parent = await prisma.evidenceLocation.findUnique({ where: { id: parentId } });
    if (!parent) throw new Error("Parent category not found");
    // Keep global unique names using Category › Slot
    storedName = name.includes("›") ? name : `${parent.name} › ${name}`;
  }
  await prisma.evidenceLocation.upsert({
    where: { name: storedName },
    create: { name: storedName, parentId, active: true },
    update: { active: true, parentId },
  });
  await audit("locker.create", {
    userId: user.id,
    detail: parentId ? `${parentId}/${storedName}` : storedName,
  });
  revalidateLookups();
}

export async function renameLockerLocationAction(id: string, formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const name = String(formData.get("name") || "").trim();
  if (!name) throw new Error("Location name required");
  const parentIdRaw = formData.get("parentId");
  let parentId: string | null | undefined = undefined;
  if (parentIdRaw !== null && parentIdRaw !== undefined) {
    parentId = String(parentIdRaw || "").trim() || null;
    if (parentId) {
      const parent = await prisma.evidenceLocation.findUnique({ where: { id: parentId } });
      if (!parent || parent.parentId) throw new Error("Invalid parent category");
      if (parentId === id) throw new Error("Location cannot be its own parent");
    }
  }

  let storedName = name;
  const effectiveParentId =
    parentId !== undefined
      ? parentId
      : (await prisma.evidenceLocation.findUnique({ where: { id } }))?.parentId || null;
  if (effectiveParentId) {
    const parent = await prisma.evidenceLocation.findUnique({ where: { id: effectiveParentId } });
    if (!parent) throw new Error("Parent category not found");
    const short = name.includes("›") ? name.split("›").pop()!.trim() : name;
    storedName = `${parent.name} › ${short}`;
  }

  const data: { name: string; parentId?: string | null } = { name: storedName };
  if (parentId !== undefined) data.parentId = parentId;
  await prisma.evidenceLocation.update({ where: { id }, data });

  // If renaming a category, rewrite child path prefixes
  if (!effectiveParentId) {
    const children = await prisma.evidenceLocation.findMany({ where: { parentId: id } });
    for (const child of children) {
      const short = child.name.includes(" › ")
        ? child.name.split(" › ").pop()!
        : child.name;
      await prisma.evidenceLocation.update({
        where: { id: child.id },
        data: { name: `${storedName} › ${short}` },
      });
    }
  }

  await audit("locker.rename", { userId: user.id, detail: `${id}:${storedName}` });
  revalidateLookups();
}

export async function deactivateLockerLocationAction(id: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await prisma.evidenceLocation.update({ where: { id }, data: { active: false } });
  // Also deactivate children
  await prisma.evidenceLocation.updateMany({
    where: { parentId: id },
    data: { active: false },
  });
  await audit("locker.deactivate", { userId: user.id, detail: id });
  revalidateLookups();
}
