import "dotenv/config";
import { sealData } from "iron-session";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const user = await prisma.user.findUniqueOrThrow({ where: { email: "admin@lab.local" } });
const password = process.env.SESSION_SECRET;
if (!password) throw new Error("SESSION_SECRET missing");
const sealed = await sealData(
  { user: { id: user.id, email: user.email, name: user.name, role: user.role } },
  { password, ttl: 60 * 60 * 8 }
);
process.stdout.write(sealed);
await prisma.$disconnect();
