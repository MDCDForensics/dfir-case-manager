import { CaseStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { Card } from "@/components/Field";
import { canViewAnalytics } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await requireUser();
  if (!canViewAnalytics(user)) redirect("/dashboard");
  const sp = await searchParams;

  const to = sp.to ? new Date(sp.to) : new Date();
  const from = sp.from
    ? new Date(sp.from)
    : new Date(to.getFullYear(), to.getMonth() - 3, to.getDate());

  const createdInRange = {
    createdAt: { gte: from, lte: to },
  };

  const [openNow, closedInRange, openedInRange, byStatus] = await Promise.all([
    prisma.case.count({ where: { status: { not: CaseStatus.CLOSED } } }),
    prisma.case.count({
      where: { status: CaseStatus.CLOSED, closedAt: { gte: from, lte: to } },
    }),
    prisma.case.count({ where: createdInRange }),
    prisma.case.groupBy({
      by: ["status"],
      _count: true,
    }),
  ]);

  const qs = new URLSearchParams({
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Analytics</h1>
          <p className="text-slate-600">Open and closed case metrics for the selected timeframe.</p>
        </div>
        <a
          href={`/api/analytics/pdf?${qs.toString()}`}
          className="rounded bg-teal-800 px-3 py-2 text-sm text-white hover:bg-teal-900"
        >
          Export PDF
        </a>
      </div>

      <Card title="Date range">
        <form className="flex flex-wrap items-end gap-3 text-sm">
          <label className="space-y-1">
            <span className="block text-slate-600">From</span>
            <input
              type="date"
              name="from"
              defaultValue={from.toISOString().slice(0, 10)}
              className="rounded border border-slate-300 px-2 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-600">To</span>
            <input
              type="date"
              name="to"
              defaultValue={to.toISOString().slice(0, 10)}
              className="rounded border border-slate-300 px-2 py-1.5"
            />
          </label>
          <button type="submit" className="rounded border px-3 py-1.5 hover:bg-white">
            Apply
          </button>
        </form>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500">Currently open</p>
          <p className="font-display text-3xl">{openNow}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Opened in range</p>
          <p className="font-display text-3xl">{openedInRange}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Closed in range</p>
          <p className="font-display text-3xl">{closedInRange}</p>
        </Card>
      </div>

      <Card title="Current caseload by status">
        <ul className="space-y-2 text-sm">
          {byStatus.map((row) => (
            <li key={row.status} className="flex justify-between border-b border-slate-100 py-2">
              <span>{row.status}</span>
              <strong>{row._count}</strong>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
