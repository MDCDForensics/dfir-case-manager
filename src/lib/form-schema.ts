import { prisma } from "@/lib/prisma";

export type BuiltinCaseKey =
  | "caseType"
  | "urgent"
  | "requestorName"
  | "requestorPhone"
  | "requestorEmail"
  | "requestorAddress"
  | "incidentDate"
  | "organization"
  | "division"
  | "subjectName"
  | "subjectEmployeeId"
  | "subjectWorkLocation"
  | "subjectBu"
  | "subjectRole"
  | "sensitiveDataExpected"
  | "synopsis"
  | "questions";

export const BUILTIN_CASE_KEYS: BuiltinCaseKey[] = [
  "caseType",
  "urgent",
  "requestorName",
  "requestorPhone",
  "requestorEmail",
  "requestorAddress",
  "incidentDate",
  "organization",
  "division",
  "subjectName",
  "subjectEmployeeId",
  "subjectWorkLocation",
  "subjectBu",
  "subjectRole",
  "sensitiveDataExpected",
  "synopsis",
  "questions",
];

const DEFAULT_SECTIONS: { key: string; title: string; sortOrder: number; fields: {
  fieldKey: string;
  label: string;
  fieldType: string;
  required: boolean;
  sortOrder: number;
}[] }[] = [
  {
    key: "CASE_DETAILS",
    title: "Case details",
    sortOrder: 1,
    fields: [
      { fieldKey: "caseType", label: "Case type", fieldType: "select", required: true, sortOrder: 1 },
      { fieldKey: "urgent", label: "Mark as urgent", fieldType: "checkbox", required: false, sortOrder: 2 },
    ],
  },
  {
    key: "REQUESTOR",
    title: "Requestor information",
    sortOrder: 2,
    fields: [
      { fieldKey: "requestorName", label: "Name", fieldType: "text", required: true, sortOrder: 1 },
      { fieldKey: "requestorPhone", label: "Phone", fieldType: "text", required: false, sortOrder: 2 },
      { fieldKey: "requestorEmail", label: "Email", fieldType: "email", required: true, sortOrder: 3 },
      { fieldKey: "requestorAddress", label: "Address", fieldType: "text", required: false, sortOrder: 4 },
      { fieldKey: "incidentDate", label: "Date of incident", fieldType: "date", required: false, sortOrder: 5 },
      { fieldKey: "organization", label: "Organization", fieldType: "text", required: false, sortOrder: 6 },
      { fieldKey: "division", label: "Division", fieldType: "text", required: false, sortOrder: 7 },
    ],
  },
  {
    key: "SUBJECT",
    title: "Subject",
    sortOrder: 3,
    fields: [
      { fieldKey: "subjectName", label: "Subject name", fieldType: "text", required: false, sortOrder: 1 },
      { fieldKey: "subjectEmployeeId", label: "Employee ID", fieldType: "text", required: false, sortOrder: 2 },
      { fieldKey: "subjectWorkLocation", label: "Work location", fieldType: "text", required: false, sortOrder: 3 },
      { fieldKey: "subjectBu", label: "Business unit", fieldType: "text", required: false, sortOrder: 4 },
      { fieldKey: "subjectRole", label: "Role", fieldType: "text", required: false, sortOrder: 5 },
      { fieldKey: "sensitiveDataExpected", label: "Sensitive data expected", fieldType: "text", required: false, sortOrder: 6 },
    ],
  },
  {
    key: "SCOPE",
    title: "Scope of examination",
    sortOrder: 4,
    fields: [
      { fieldKey: "synopsis", label: "Synopsis of known facts", fieldType: "textarea", required: true, sortOrder: 1 },
      { fieldKey: "questions", label: "Questions to be answered", fieldType: "textarea", required: false, sortOrder: 2 },
    ],
  },
];

/** Ensure default intake sections/fields exist (idempotent). Does not overwrite renamed labels. */
export async function ensureDefaultFormSchema() {
  for (const section of DEFAULT_SECTIONS) {
    const row = await prisma.formSection.upsert({
      where: { key: section.key },
      create: {
        key: section.key,
        title: section.title,
        sortOrder: section.sortOrder,
      },
      update: {},
    });
    for (const field of section.fields) {
      await prisma.formFieldDef.upsert({
        where: {
          sectionId_fieldKey: { sectionId: row.id, fieldKey: field.fieldKey },
        },
        create: {
          sectionId: row.id,
          fieldKey: field.fieldKey,
          label: field.label,
          fieldType: field.fieldType,
          required: field.required,
          enabled: true,
          builtin: true,
          sortOrder: field.sortOrder,
        },
        update: {},
      });
    }
  }
}

export async function getIntakeFormSchema() {
  await ensureDefaultFormSchema();
  return prisma.formSection.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
    },
  });
}

export function isBuiltinCaseKey(key: string): key is BuiltinCaseKey {
  return (BUILTIN_CASE_KEYS as string[]).includes(key);
}

export function readCustomFields(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v == null) continue;
    out[k] = String(v);
  }
  return out;
}

export function labelMapFromSchema(
  sections: { fields: { fieldKey: string; label: string; enabled: boolean }[] }[]
) {
  const map: Record<string, string> = {};
  for (const s of sections) {
    for (const f of s.fields) {
      if (f.enabled) map[f.fieldKey] = f.label;
    }
  }
  return map;
}
