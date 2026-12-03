"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { ensureDefaultFormSchema, isBuiltinCaseKey } from "@/lib/form-schema";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/session";

function revalidateForms() {
  revalidatePath("/admin/intake-fields");
  revalidatePath("/cases/new");
  revalidatePath("/cases");
  revalidatePath("/help");
}

export async function updateFormSectionAction(sectionId: string, formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const title = String(formData.get("title") || "").trim();
  if (!title) throw new Error("Section title required");
  await prisma.formSection.update({
    where: { id: sectionId },
    data: { title },
  });
  await audit("form_section.update", { userId: user.id, detail: `${sectionId}:${title}` });
  revalidateForms();
}

export async function updateFormFieldAction(fieldId: string, formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const label = String(formData.get("label") || "").trim();
  if (!label) throw new Error("Label required");
  const required = formData.get("required") === "on";
  const enabled = formData.get("enabled") === "on";
  await prisma.formFieldDef.update({
    where: { id: fieldId },
    data: {
      label,
      required,
      enabled,
      helpText: String(formData.get("helpText") || "") || null,
    },
  });
  await audit("form_field.update", { userId: user.id, detail: `${fieldId}:${label}` });
  revalidateForms();
}

export async function addCustomFormFieldAction(formData: FormData) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  await ensureDefaultFormSchema();
  const sectionId = String(formData.get("sectionId") || "");
  const label = String(formData.get("label") || "").trim();
  const fieldType = String(formData.get("fieldType") || "text");
  if (!sectionId || !label) throw new Error("Section and label required");

  const section = await prisma.formSection.findUnique({ where: { id: sectionId } });
  if (!section) throw new Error("Section not found");

  const baseKey = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40) || "field";
  let fieldKey = `custom_${baseKey}`;
  let n = 1;
  while (
    isBuiltinCaseKey(fieldKey) ||
    (await prisma.formFieldDef.findUnique({
      where: { sectionId_fieldKey: { sectionId, fieldKey } },
    }))
  ) {
    fieldKey = `custom_${baseKey}_${n++}`;
  }

  const maxSort = await prisma.formFieldDef.aggregate({
    where: { sectionId },
    _max: { sortOrder: true },
  });

  await prisma.formFieldDef.create({
    data: {
      sectionId,
      fieldKey,
      label,
      fieldType: ["text", "textarea", "date", "email", "checkbox"].includes(fieldType)
        ? fieldType
        : "text",
      required: formData.get("required") === "on",
      enabled: true,
      builtin: false,
      sortOrder: (maxSort._max.sortOrder || 0) + 1,
    },
  });
  await audit("form_field.create", { userId: user.id, detail: `${section.key}:${fieldKey}` });
  revalidateForms();
}

export async function removeCustomFormFieldAction(fieldId: string) {
  const user = await requireRoles(Role.SYSTEM_ADMIN);
  const field = await prisma.formFieldDef.findUnique({ where: { id: fieldId } });
  if (!field) return;
  if (field.builtin) throw new Error("Built-in fields cannot be deleted — disable them instead");
  await prisma.formFieldDef.delete({ where: { id: fieldId } });
  await audit("form_field.delete", { userId: user.id, detail: field.fieldKey });
  revalidateForms();
}
