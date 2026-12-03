import { LookupKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function listLookups(kind: LookupKind) {
  return prisma.lookupOption.findMany({
    where: { kind, active: true },
    orderBy: [{ sortOrder: "asc" }, { value: "asc" }],
  });
}

/** Resolve selected value or create a new lookup entry. */
export async function resolveLookupValue(
  kind: LookupKind,
  selected: string,
  newValue?: string
) {
  const created = (newValue || "").trim();
  if (created) {
    const row = await prisma.lookupOption.upsert({
      where: { kind_value: { kind, value: created } },
      create: { kind, value: created },
      update: { active: true },
    });
    return row.value;
  }
  const value = (selected || "").trim();
  if (!value || value === "__new__") {
    throw new Error(`Select or add a ${kind.replace(/_/g, " ").toLowerCase()}`);
  }
  await prisma.lookupOption.upsert({
    where: { kind_value: { kind, value } },
    create: { kind, value },
    update: { active: true },
  });
  return value;
}
