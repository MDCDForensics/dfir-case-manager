import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function upsertUser(
  email: string,
  name: string,
  role: Role,
  password: string
) {
  const passwordHash = await bcrypt.hash(password, 12);
  return prisma.user.upsert({
    where: { email },
    create: { email, name, role, passwordHash },
    update: { name, role, passwordHash, active: true, failedLogins: 0, lockedUntil: null },
  });
}

async function ensureFormSchema() {
  const sections = [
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
  ] as const;

  for (const section of sections) {
    const row = await prisma.formSection.upsert({
      where: { key: section.key },
      create: { key: section.key, title: section.title, sortOrder: section.sortOrder },
      update: {},
    });
    for (const field of section.fields) {
      await prisma.formFieldDef.upsert({
        where: { sectionId_fieldKey: { sectionId: row.id, fieldKey: field.fieldKey } },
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
  console.log("Intake form schema ensured.");
}

async function main() {
  await ensureFormSchema();

  const defaultPassword = process.env.SEED_PASSWORD;
  if (!defaultPassword) {
    console.log("SEED_PASSWORD not set — skipping user seed.");
    return;
  }

  await upsertUser("admin@lab.local", "Lab Admin", Role.SYSTEM_ADMIN, defaultPassword);
  await upsertUser("intake@lab.local", "Intake Admin", Role.INTAKE_ADMIN, defaultPassword);
  await upsertUser("examiner1@lab.local", "Examiner One", Role.EXAMINER, defaultPassword);
  await upsertUser("examiner2@lab.local", "Examiner Two", Role.EXAMINER, defaultPassword);
  await upsertUser("submitter1@lab.local", "Submitter One", Role.SUBMITTER, defaultPassword);
  await upsertUser("submitter2@lab.local", "Submitter Two", Role.SUBMITTER, defaultPassword);
  await upsertUser("analytics@lab.local", "Analytics Viewer", Role.ANALYTICS, defaultPassword);

  await prisma.appSetting.upsert({
    where: { key: "APP_BASE_URL" },
    create: {
      key: "APP_BASE_URL",
      value: process.env.APP_BASE_URL || "http://localhost:3000",
    },
    update: {},
  });

  // Catalog and protocols stay empty by default for ISO 17025 lab setup.
  console.log("Seed complete.");
  console.log(`Default password for seeded users: ${defaultPassword}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
