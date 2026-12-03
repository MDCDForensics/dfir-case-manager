import Link from "next/link";
import { CaseStatus, Role } from "@prisma/client";
import { currentTaskLabel } from "@/components/CaseProgressBar";
import { Card } from "@/components/Field";
import { labelCaseType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isLabUser } from "@/lib/access";

export default async function DashboardPage() {
  const user = await requireUser();
  const lab = isLabUser(user);

  const where =
    user.role === Role.SUBMITTER
      ? { createdById: user.id }
      : user.role === Role.EXAMINER
        ? {
            OR: [
              { assignedToId: user.id },
              { status: CaseStatus.SUBMITTED },
              { assignedToId: null },
            ],
          }
        : {};

  const [openCount, closedCount, recent, queue] = await Promise.all([
    prisma.case.count({
      where: {
        ...(user.role === Role.SUBMITTER ? { createdById: user.id } : {}),
        status: { not: CaseStatus.CLOSED },
      },
    }),
    prisma.case.count({
      where: {
        ...(user.role === Role.SUBMITTER ? { createdById: user.id } : {}),
        status: CaseStatus.CLOSED,
      },
    }),
    prisma.case.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { assignedTo: true, tasks: true },
    }),
    lab
      ? prisma.case.findMany({
          where: { status: CaseStatus.SUBMITTED },
          orderBy: [{ urgent: "desc" }, { createdAt: "asc" }],
          take: 10,
          include: { tasks: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-slate-900">Dashboard</h1>
        <p className="text-slate-600">Welcome back, {user.name}.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500">Open cases</p>
          <p className="font-display text-3xl">{openCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Closed cases</p>
          <p className="font-display text-3xl">{closedCount}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Quick actions</p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {(user.role === Role.SUBMITTER || lab) && (
              <Link className="text-teal-800 underline" href="/cases/new">
                New intake
              </Link>
            )}
            <Link className="text-teal-800 underline" href="/cases">
              Browse cases
            </Link>
          </div>
        </Card>
      </div>

      {lab && queue.length > 0 ? (
        <Card title="Unassigned queue">
          <ul className="divide-y divide-slate-100">
            {queue.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/cases/${c.caseNumber}`} className="font-medium text-teal-900">
                    {c.caseNumber}
                  </Link>
                  <span className="ml-2 text-sm text-slate-500">
                    {labelCaseType(c.caseType)}
                    {c.urgent ? " · Urgent" : ""}
                  </span>
                </div>
                <span className="inline-flex rounded bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-950">
                  {currentTaskLabel(c.tasks, c.status === CaseStatus.CLOSED)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="Recent cases">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-4">Case</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Task</th>
                <th className="py-2 pr-4">Assignee</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="py-2 pr-4">
                    <Link href={`/cases/${c.caseNumber}`} className="font-medium text-teal-900">
                      {c.caseNumber}
                    </Link>
                    {c.urgent ? (
                      <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-800">
                        Urgent
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 pr-4">{labelCaseType(c.caseType)}</td>
                  <td className="py-2 pr-4">
                    <span className="inline-flex rounded bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-950">
                      {currentTaskLabel(c.tasks, c.status === CaseStatus.CLOSED)}
                    </span>
                  </td>
                  <td className="py-2 pr-4">{c.assignedTo?.name || "—"}</td>
                  <td className="py-2">{fmtDate(c.updatedAt)}</td>
                </tr>
              ))}
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-slate-500">
                    No cases yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
