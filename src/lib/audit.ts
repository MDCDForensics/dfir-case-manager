import { prisma } from "./prisma";

export async function audit(
  action: string,
  opts: { userId?: string | null; caseId?: string | null; detail?: string } = {}
) {
  await prisma.auditLog.create({
    data: {
      action,
      userId: opts.userId ?? null,
      caseId: opts.caseId ?? null,
      detail: opts.detail,
    },
  });
}
