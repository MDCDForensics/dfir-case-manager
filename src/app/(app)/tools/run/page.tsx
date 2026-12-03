import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { Card } from "@/components/Field";
import { RunTestForm } from "@/components/RunTestForm";
import { ToolsNav } from "@/components/ToolsNav";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function RunTestPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sp = await searchParams;

  const [items, protocols] = await Promise.all([
    prisma.catalogItem.findMany({
      where: { active: true },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      select: {
        id: true,
        kind: true,
        name: true,
        version: true,
        model: true,
      },
    }),
    prisma.testingProtocol.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        procedure: true,
        scope: true,
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Run test</h1>
        <p className="text-slate-600">
          Choose a software/hardware entity, select a testing protocol, document the work, and
          record Pass or Fail.
        </p>
      </div>
      <ToolsNav current="/tools/run" />

      {items.length === 0 || protocols.length === 0 ? (
        <Card title="Not ready yet">
          <p className="text-sm text-slate-600">
            You need at least one catalog entity and one active protocol before logging a test.
          </p>
          <div className="mt-3 flex gap-3 text-sm">
            <Link href="/tools/catalog" className="text-teal-800 underline">
              Catalog
            </Link>
            <Link href="/tools/protocols" className="text-teal-800 underline">
              Protocols
            </Link>
          </div>
        </Card>
      ) : (
        <Card title="Log validation test">
          <RunTestForm items={items} protocols={protocols} initialItemId={sp.item} />
        </Card>
      )}
    </div>
  );
}
