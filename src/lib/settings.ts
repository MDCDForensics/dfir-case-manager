import { prisma } from "./prisma";

export async function getSetting(key: string, fallback = "") {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string) {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function getAppBaseUrl() {
  const fromDb = await getSetting("APP_BASE_URL");
  return fromDb || process.env.APP_BASE_URL || "http://localhost:3000";
}
