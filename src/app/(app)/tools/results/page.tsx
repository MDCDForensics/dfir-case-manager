import Link from "next/link";
import { Role, TestResult } from "@prisma/client";
import { redirect } from "next/navigation";
import { deleteCatalogItemAction, deleteEntityTestAction } from "@/app/actions/catalog";
import { Button, Card } from "@/components/Field";
import { ToolsNav } from "@/components/ToolsNav";
import { CATALOG_KIND_LABELS, TEST_RESULT_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; result?: string }>;
}) {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sp = await searchParams;
  const kindFilter =
    sp.kind === "SOFTWARE" || sp.kind === "HARDWARE" ? sp.kind : undefined;
  const resultFilter =
    sp.result === "PASS" || sp.result === "FAIL" ? (sp.result as TestResult) : undefined;

  const [entities, tests] = await Promise.all([
    prisma.catalogItem.findMany({
      where: { active: true, ...(kindFilter ? { kind: kindFilter } : {}) },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: {
        tests: {
          orderBy: { testedAt: "desc" },
          take: 1,
          include: { protocol: true },
        },
        _count: { select: { tests: true } },
      },
    }),
    prisma.entityTest.findMany({
      where: {
        ...(resultFilter ? { result: resultFilter } : {}),
        ...(kindFilter ? { catalogItem: { kind: kindFilter } } : {}),
      },
      orderBy: { testedAt: "desc" },
      take: 200,
      include: {
        catalogItem: true,
        protocol: true,
        testedBy: true,
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Entities & test results</h1>
          <p className="text-slate-600">
            All catalog entities with latest status, plus the full Pass/Fail test log.
          </p>
        </div>
        <a
          href="/api/tools/export"
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          Export CSV
        </a>
      </div>
      <ToolsNav current="/tools/results" />

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/tools/results" className="rounded border px-2 py-1 hover:bg-white">
          All
        </Link>
        <Link
          href="/tools/results?kind=SOFTWARE"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Software
        </Link>
        <Link
          href="/tools/results?kind=HARDWARE"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Hardware
        </Link>
        <Link
          href="/tools/results?result=PASS"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Pass only
        </Link>
        <Link
          href="/tools/results?result=FAIL"
          className="rounded border px-2 py-1 hover:bg-white"
        >
          Fail only
        </Link>
      </div>

      <Card title={`Entities (${entities.length})`}>
        {entities.length === 0 ? (
          <p className="text-sm text-slate-500">No catalog entities yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Entity</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Tests</th>
                  <th className="py-2 pr-4">Latest result</th>
                  <th className="py-2 pr-4">Latest protocol</th>
                  {user.role === Role.SYSTEM_ADMIN ? <th className="py-2">Admin</th> : null}
                </tr>
              </thead>
              <tbody>
                {entities.map((e) => {
                  const latest = e.tests[0];
                  return (
                    <tr key={e.id} className="border-t border-slate-100">
                      <td className="py-2 pr-4">
                        <Link
                          href={`/tools/catalog/${e.id}`}
                          className="font-medium text-teal-900 underline"
                        >
                          {e.name}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{CATALOG_KIND_LABELS[e.kind]}</td>
                      <td className="py-2 pr-4">{e._count.tests}</td>
                      <td className="py-2 pr-4">
                        {latest ? (
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              latest.result === "PASS"
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-rose-100 text-rose-900"
                            }`}
                          >
                            {TEST_RESULT_LABELS[latest.result]} · {fmtDate(latest.testedAt)}
                          </span>
                        ) : (
                          <span className="text-slate-500">No tests</span>
                        )}
                      </td>
                      <td className="py-2 pr-4">{latest?.protocol.name || "—"}</td>
                      {user.role === Role.SYSTEM_ADMIN ? (
                        <td className="py-2">
                          <form
                            action={async () => {
                              "use server";
                              await deleteCatalogItemAction(e.id);
                            }}
                          >
                            <Button type="submit" variant="danger">
                              Delete
                            </Button>
                          </form>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={`Test log (${tests.length}${tests.length >= 200 ? "+" : ""})`}>
        {tests.length === 0 ? (
          <p className="text-sm text-slate-500">No tests logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 pr-4">When</th>
                  <th className="py-2 pr-4">Entity</th>
                  <th className="py-2 pr-4">Protocol</th>
                  <th className="py-2 pr-4">Result</th>
                  <th className="py-2 pr-4">Tester</th>
                  <th className="py-2 pr-4">Work / notes</th>
                  {user.role === Role.SYSTEM_ADMIN ? <th className="py-2">Admin</th> : null}
                </tr>
              </thead>
              <tbody>
                {tests.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100 align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">{fmtDate(t.testedAt)}</td>
                    <td className="py-2 pr-4">
                      <Link
                        href={`/tools/catalog/${t.catalogItemId}`}
                        className="text-teal-900 underline"
                      >
                        {t.catalogItem.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {CATALOG_KIND_LABELS[t.catalogItem.kind]}
                      </div>
                    </td>
                    <td className="py-2 pr-4">{t.protocol.name}</td>
                    <td className="py-2 pr-4">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          t.result === "PASS"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-rose-100 text-rose-900"
                        }`}
                      >
                        {TEST_RESULT_LABELS[t.result]}
                      </span>
                    </td>
                    <td className="py-2 pr-4">{t.testedBy.name}</td>
                    <td className="py-2 pr-4 text-slate-600">
                      {t.performedWork ? <div>{t.performedWork}</div> : null}
                      {t.notes ? <div className="text-slate-500">{t.notes}</div> : null}
                      {!t.performedWork && !t.notes ? "—" : null}
                    </td>
                    {user.role === Role.SYSTEM_ADMIN ? (
                      <td className="py-2">
                        <form
                          action={async () => {
                            "use server";
                            await deleteEntityTestAction(t.id);
                          }}
                        >
                          <Button type="submit" variant="danger">
                            Delete
                          </Button>
                        </form>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
