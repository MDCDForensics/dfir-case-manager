import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { Card } from "@/components/Field";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sp = await searchParams;
  const q = (sp.q || "").trim();

  const logs = await prisma.auditLog.findMany({
    where: q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" } },
            { detail: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { case: { caseNumber: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      user: true,
      case: true,
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          <Link href="/admin" className="underline">
            Administration
          </Link>{" "}
          / Audit log
        </p>
        <h1 className="font-display text-3xl">Audit log</h1>
        <p className="text-slate-600">
          Background trail of user actions across cases, evidence, tools, and administration.
        </p>
      </div>

      <form className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search action, user, case, detail…"
          className="min-w-[240px] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          Search
        </button>
      </form>

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-4">When</th>
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Case</th>
                <th className="py-2">Detail</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-slate-100 align-top">
                  <td className="py-2 pr-4 whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                  <td className="py-2 pr-4">
                    {l.user ? (
                      <>
                        {l.user.name}
                        <div className="text-xs text-slate-500">{l.user.email}</div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs">{l.action}</td>
                  <td className="py-2 pr-4">
                    {l.case ? (
                      <Link href={`/cases/${l.case.caseNumber}`} className="underline">
                        {l.case.caseNumber}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 text-slate-600">{l.detail || "—"}</td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-slate-500">
                    No audit events match this filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">Showing up to 500 most recent events.</p>
      </Card>
    </div>
  );
}
