"use server";

import {
  CatalogItemKind,
  ProtocolScope,
  Role,
  TestResult,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/session";

function revalidateTools() {
  revalidatePath("/tools");
  revalidatePath("/tools/catalog");
  revalidatePath("/tools/protocols");
  revalidatePath("/tools/run");
  revalidatePath("/tools/results");
}

export async function createCatalogItemAction(formData: FormData) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  const kind = String(formData.get("kind") || "SOFTWARE") as CatalogItemKind;
  const item = await prisma.catalogItem.create({
    data: {
      kind,
      name: String(formData.get("name") || "").trim(),
      vendor: String(formData.get("vendor") || "") || null,
      version: String(formData.get("version") || "") || null,
      model: String(formData.get("model") || "") || null,
      serialNumber: String(formData.get("serialNumber") || "") || null,
      location: String(formData.get("location") || "") || null,
      notes: String(formData.get("notes") || "") || null,
    },
  });
  await audit("catalog.create", { userId: user.id, detail: `${kind}:${item.name}` });
  revalidateTools();
  redirect(`/tools/catalog/${item.id}`);
}

export async function createProtocolAction(formData: FormData) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  await prisma.testingProtocol.create({
    data: {
      name: String(formData.get("name") || "").trim(),
      description: String(formData.get("description") || "").trim(),
      procedure: String(formData.get("procedure") || "").trim(),
      scope: String(formData.get("scope") || "BOTH") as ProtocolScope,
      createdById: user.id,
    },
  });
  await audit("protocol.create", { userId: user.id });
  revalidateTools();
  redirect("/tools/protocols");
}

export async function deactivateProtocolAction(protocolId: string) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  await prisma.testingProtocol.update({
    where: { id: protocolId },
    data: { active: false },
  });
  await audit("protocol.deactivate", { userId: user.id, detail: protocolId });
  revalidateTools();
}

export async function deactivateCatalogItemAction(itemId: string) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  await prisma.catalogItem.update({
    where: { id: itemId },
    data: { active: false },
  });
  await audit("catalog.deactivate", { userId: user.id, detail: itemId });
  revalidateTools();
  redirect("/tools/catalog");
}

/** Hard-delete catalog entity — System Admin only. */
export async function deleteCatalogItemAction(itemId: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await prisma.catalogItem.delete({ where: { id: itemId } });
  await audit("catalog.delete", { userId: user.id, detail: itemId });
  revalidateTools();
  redirect("/tools/catalog");
}

/** Hard-delete a test result — System Admin only. */
export async function deleteEntityTestAction(testId: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const test = await prisma.entityTest.findUnique({ where: { id: testId } });
  if (!test) throw new Error("Test not found");
  await prisma.entityTest.delete({ where: { id: testId } });
  await audit("entity_test.delete", { userId: user.id, detail: testId });
  revalidateTools();
  revalidatePath(`/tools/catalog/${test.catalogItemId}`);
}

export async function runEntityTestAction(formData: FormData) {
  const user = await requireRoles(Role.EXAMINER, Role.SYSTEM_ADMIN, Role.INTAKE_ADMIN);
  const catalogItemId = String(formData.get("catalogItemId") || "");
  const protocolId = String(formData.get("protocolId") || "");
  const result = String(formData.get("result") || "PASS") as TestResult;
  const testedAt = new Date(String(formData.get("testedAt") || new Date().toISOString()));

  const [item, protocol] = await Promise.all([
    prisma.catalogItem.findUnique({ where: { id: catalogItemId } }),
    prisma.testingProtocol.findUnique({ where: { id: protocolId } }),
  ]);
  if (!item || !item.active) throw new Error("Catalog item not found");
  if (!protocol || !protocol.active) throw new Error("Protocol not found");
  if (protocol.scope !== "BOTH" && protocol.scope !== item.kind) {
    throw new Error(`Protocol scope ${protocol.scope} does not apply to ${item.kind}`);
  }

  const test = await prisma.entityTest.create({
    data: {
      catalogItemId,
      protocolId,
      testedAt,
      result,
      performedWork: String(formData.get("performedWork") || "") || null,
      notes: String(formData.get("notes") || "") || null,
      testedById: user.id,
    },
  });
  await audit("entity_test.create", {
    userId: user.id,
    detail: `${item.name}:${protocol.name}:${result}`,
  });
  revalidateTools();
  revalidatePath(`/tools/catalog/${catalogItemId}`);
  redirect(`/tools/catalog/${catalogItemId}?logged=${test.id}`);
}
