import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { Card } from "@/components/Field";
import { ToolsNav } from "@/components/ToolsNav";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function ToolsOverviewPage() {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");

  const [softwareCount, hardwareCount, protocolCount, testCount] = await Promise.all([
    prisma.catalogItem.count({ where: { active: true, kind: "SOFTWARE" } }),
    prisma.catalogItem.count({ where: { active: true, kind: "HARDWARE" } }),
    prisma.testingProtocol.count({ where: { active: true } }),
    prisma.entityTest.count(),
  ]);

  const empty = softwareCount + hardwareCount + protocolCount === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Tools & hardware</h1>
          <p className="text-slate-600">
            ISO 17025 catalog, testing protocols, and pass/fail test records.
          </p>
        </div>
        <a
          href="/api/tools/export"
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          Export results CSV
        </a>
      </div>

      <ToolsNav current="/tools" />

      {empty ? (
        <Card title="Start empty — build your lab catalog">
          <p className="text-sm text-slate-600">
            No software, hardware, or protocols yet. Add the tools and devices your cases
            touch, define testing protocols, then log pass/fail results against each entity.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>
              <strong>Software:</strong> Magnet AXIOM, FTK Imager, FTK, EnCase, etc.
            </li>
            <li>
              <strong>Hardware:</strong> FRED workstations, write blockers, and any device a
              case will touch.
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link className="text-teal-800 underline" href="/tools/catalog">
              Add catalog items
            </Link>
            <Link className="text-teal-800 underline" href="/tools/protocols">
              Create testing protocols
            </Link>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-slate-500">Software</p>
          <p className="font-display text-3xl">{softwareCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Hardware</p>
          <p className="font-display text-3xl">{hardwareCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Active protocols</p>
          <p className="font-display text-3xl">{protocolCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Logged tests</p>
          <p className="font-display text-3xl">{testCount}</p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="1. Catalog">
          <p className="text-sm text-slate-600">
            Register software and hardware entities used in examinations.
          </p>
          <Link href="/tools/catalog" className="mt-3 inline-block text-sm text-teal-800 underline">
            Open catalog
          </Link>
        </Card>
        <Card title="2. Protocols">
          <p className="text-sm text-slate-600">
            Define what you are testing and the procedure used to test it.
          </p>
          <Link
            href="/tools/protocols"
            className="mt-3 inline-block text-sm text-teal-800 underline"
          >
            Manage protocols
          </Link>
        </Card>
        <Card title="3. Run & review">
          <p className="text-sm text-slate-600">
            Select an entity and protocol, record Pass/Fail, then review all results.
          </p>
          <div className="mt-3 flex gap-3 text-sm">
            <Link href="/tools/run" className="text-teal-800 underline">
              Run test
            </Link>
            <Link href="/tools/results" className="text-teal-800 underline">
              All results
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
