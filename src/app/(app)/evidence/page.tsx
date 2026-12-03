import Link from "next/link";
import { EvidenceLabStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { Card } from "@/components/Field";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function EvidenceIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  const user = await requireUser();
  if (!isLabUser(user) && user.role !== Role.SYSTEM_ADMIN) redirect("/dashboard");
  const sp = await searchParams;
  const statusFilter =
    sp.status === "IN_LAB" || sp.status === "RETURNED"
      ? (sp.status as EvidenceLabStatus)
      : undefined;

  const items = await prisma.evidence.findMany({
    where: {
      ...(statusFilter ? { labStatus: statusFilter } : {}),
      ...(sp.type ? { deviceType: sp.type } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      case: true,
      location: true,
      _count: { select: { custodyEvents: true, photos: true, forensicImages: true } },
    },
  });

  const exportHref = statusFilter
    ? `/api/evidence/export?status=${statusFilter}`
    : "/api/evidence/export";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Evidence</h1>
          <p className="text-slate-600">
            All evidence items across cases. Filter for lab audits vs returned devices.
          </p>
        </div>
        <a
          href={exportHref}
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          Export CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/evidence"
          className={`rounded border px-3 py-1.5 ${!statusFilter ? "border-teal-800 bg-teal-50" : "border-slate-200 bg-white"}`}
        >
          All
        </Link>
        <Link
          href="/evidence?status=IN_LAB"
          className={`rounded border px-3 py-1.5 ${statusFilter === "IN_LAB" ? "border-teal-800 bg-teal-50" : "border-slate-200 bg-white"}`}
        >
          In lab
        </Link>
        <Link
          href="/evidence?status=RETURNED"
          className={`rounded border px-3 py-1.5 ${statusFilter === "RETURNED" ? "border-teal-800 bg-teal-50" : "border-slate-200 bg-white"}`}
        >
          Returned
        </Link>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-4">Evidence</th>
                <th className="py-2 pr-4">Case</th>
                <th className="py-2 pr-4">Device</th>
                <th className="py-2 pr-4">Tags</th>
                <th className="py-2 pr-4">Locker</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id} className="border-t border-slate-100">
                  <td className="py-2 pr-4">
                    <Link
                      href={`/evidence/${e.evidenceNumber}`}
                      className="font-medium text-teal-900 underline"
                    >
                      {e.evidenceNumber}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {e._count.forensicImages} images · {e._count.photos} photos ·{" "}
                      {e._count.custodyEvents} COC
                    </div>
                  </td>
                  <td className="py-2 pr-4">
                    <Link href={`/cases/${e.case.caseNumber}`} className="underline">
                      {e.case.caseNumber}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">
                    {labelDeviceType(e.deviceType)}
                    <div className="text-slate-500">
                      {[e.manufacturer, e.model].filter(Boolean).join(" ") || "—"}
                    </div>
                  </td>
                  <td className="py-2 pr-4 text-slate-600">
                    {[e.propertyTag && `Prop ${e.propertyTag}`, e.serviceTag && `Svc ${e.serviceTag}`]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </td>
                  <td className="py-2 pr-4">{e.location?.name || "—"}</td>
                  <td className="py-2 pr-4">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${
                        e.labStatus === "IN_LAB"
                          ? "bg-teal-100 text-teal-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {LAB_STATUS_LABELS[e.labStatus]}
                    </span>
                  </td>
                  <td className="py-2">{fmtDate(e.updatedAt)}</td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-slate-500">
                    No evidence items match this filter.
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
