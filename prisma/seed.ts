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

async function main() {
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

  await prisma.catalogItem.createMany({
    data: [
      { kind: "TOOL", name: "Magnet AXIOM", vendor: "Magnet Forensics", version: "" },
      { kind: "HARDWARE", name: "Write Blocker", vendor: "Generic", version: "" },
    ],
    skipDuplicates: true,
  });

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
