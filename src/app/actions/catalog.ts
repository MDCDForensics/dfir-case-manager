"use server";

import { CatalogItemKind, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/session";

export async function createCatalogItemAction(formData: FormData) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  await prisma.catalogItem.create({
    data: {
      kind: String(formData.get("kind") || "TOOL") as CatalogItemKind,
      name: String(formData.get("name") || "").trim(),
      vendor: String(formData.get("vendor") || "") || null,
      version: String(formData.get("version") || "") || null,
      serialNumber: String(formData.get("serialNumber") || "") || null,
      notes: String(formData.get("notes") || "") || null,
    },
  });
  await audit("catalog.create", { userId: user.id });
  revalidatePath("/tools");
}

export async function addValidationAction(formData: FormData) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  const catalogItemId = String(formData.get("catalogItemId") || "");
  const validatedAt = new Date(String(formData.get("validatedAt") || new Date().toISOString()));
  await prisma.toolValidation.create({
    data: {
      catalogItemId,
      validatedAt,
      result: String(formData.get("result") || "").trim(),
      notes: String(formData.get("notes") || "") || null,
      validatedById: user.id,
    },
  });
  await audit("validation.create", { userId: user.id, detail: catalogItemId });
  revalidatePath("/tools");
}
