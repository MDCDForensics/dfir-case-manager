import Link from "next/link";
import { Role } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import {
  deactivateCatalogItemAction,
  deleteCatalogItemAction,
  deleteEntityTestAction,
} from "@/app/actions/catalog";
import { Button, Card } from "@/components/Field";
import { ToolsNav } from "@/components/ToolsNav";
import { CATALOG_KIND_LABELS, TEST_RESULT_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function CatalogItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ logged?: string }>;
}) {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const { id } = await params;
  const sp = await searchParams;

  const item = await prisma.catalogItem.findUnique({
    where: { id },
    include: {
      tests: {
        orderBy: { testedAt: "desc" },
        include: { protocol: true, testedBy: true },
      },
    },
  });
  if (!item || !item.active) notFound();

  async function deactivate() {
    "use server";
    await deactivateCatalogItemAction(id);
  }
  async function hardDelete() {
    "use server";
    await deleteCatalogItemAction(id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            <Link href="/tools/catalog" className="underline">
              Catalog
            </Link>{" "}
            / {CATALOG_KIND_LABELS[item.kind]}
          </p>
          <h1 className="font-display text-3xl">{item.name}</h1>
          <p className="text-slate-600">
            {[item.vendor, item.version || item.model, item.serialNumber, item.location]
              .filter(Boolean)
              .join(" · ") || "No extra details"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/tools/run?item=${item.id}`}
            className="rounded bg-teal-800 px-3 py-2 text-sm text-white hover:bg-teal-900"
          >
            Run test on this entity
          </Link>
          <form action={deactivate}>
            <Button type="submit" variant="secondary">
              Retire from catalog
            </Button>
          </form>
          {user.role === Role.SYSTEM_ADMIN ? (
            <form action={hardDelete}>
              <Button type="submit" variant="danger">
                Delete entity
              </Button>
            </form>
          ) : null}
        </div>
      </div>

      <ToolsNav current="/tools/catalog" />

      {sp.logged ? (
        <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Test logged successfully.
        </p>
      ) : null}

      {item.notes ? (
        <Card title="Notes">
          <p className="whitespace-pre-wrap text-sm text-slate-700">{item.notes}</p>
        </Card>
      ) : null}

      <Card title={`Test history (${item.tests.length})`}>
        {item.tests.length === 0 ? (
          <p className="text-sm text-slate-500">No tests logged for this entity yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 pr-4">When</th>
                  <th className="py-2 pr-4">Protocol</th>
                  <th className="py-2 pr-4">Result</th>
                  <th className="py-2 pr-4">Tester</th>
                  <th className="py-2 pr-4">Work / notes</th>
                  {user.role === Role.SYSTEM_ADMIN ? <th className="py-2">Admin</th> : null}
                </tr>
              </thead>
              <tbody>
                {item.tests.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100 align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">{fmtDate(t.testedAt)}</td>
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
