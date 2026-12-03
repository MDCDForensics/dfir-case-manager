import Link from "next/link";
import { CaseStatus, Role } from "@prisma/client";
import { currentTaskLabel } from "@/components/CaseProgressBar";
import { Card } from "@/components/Field";
import { STATUS_LABELS, labelCaseType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function CasesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const statusFilter =
    sp.status && Object.values(CaseStatus).includes(sp.status as CaseStatus)
      ? (sp.status as CaseStatus)
      : undefined;

  const cases = await prisma.case.findMany({
    where: {
      ...(user.role === Role.SUBMITTER ? { createdById: user.id } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    orderBy: [{ urgent: "desc" }, { updatedAt: "desc" }],
    include: { assignedTo: true, createdBy: true, tasks: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Cases</h1>
          <p className="text-slate-600">
            {user.role === Role.SUBMITTER ? "Your submitted cases" : "All lab cases"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/cases" className="rounded border px-2 py-1 hover:bg-white">
            All
          </Link>
          {Object.values(CaseStatus).map((s) => (
            <Link
              key={s}
              href={`/cases?status=${s}`}
              className="rounded border px-2 py-1 hover:bg-white"
            >
              {STATUS_LABELS[s]}
            </Link>
          ))}
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-4">Case</th>
                <th className="py-2 pr-4">Requestor</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Task</th>
                <th className="py-2 pr-4">Assignee</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="py-2 pr-4">
                    <Link href={`/cases/${c.caseNumber}`} className="font-medium text-teal-900">
                      {c.caseNumber}
                    </Link>
                    {c.urgent ? (
                      <span className="ml-2 rounded bg-rose-100 px-1.5 text-xs text-rose-800">
                        Urgent
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 pr-4">{c.requestorName}</td>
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
              {cases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-slate-500">
                    No cases found.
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
