import Link from "next/link";
import { notFound } from "next/navigation";
import { assertCaseAccess } from "@/app/actions/cases";
import { Card } from "@/components/Field";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

function lockerMismatch(lockerName: string | null | undefined, lastMove: string | null | undefined) {
  if (!lockerName || !lastMove) return false;
  const a = lockerName.trim().toLowerCase();
  const b = lastMove.trim().toLowerCase();
  if (a === b) return false;
  // treat "Locker 1 › A1" vs "A1" as soft match if contained
  if (a.includes(b) || b.includes(a)) return false;
  return true;
}

export default async function CaseInventoryPage({
  params,
}: {
  params: Promise<{ caseNumber: string }>;
}) {
  const { caseNumber } = await params;
  const decoded = decodeURIComponent(caseNumber);
  const access = await assertCaseAccess(decoded);
  if (!access) notFound();
  const { case: c } = access;

  const evidence = await prisma.evidence.findMany({
    where: { caseId: c.id },
    include: {
      location: true,
      submission: true,
      custodyEvents: { orderBy: { eventDate: "desc" }, take: 1 },
      examinations: { select: { id: true } },
    },
    orderBy: { itemSeq: "asc" },
  });

  const mismatches = evidence.filter((e) =>
    lockerMismatch(e.location?.name, e.custodyEvents[0]?.locationPurpose)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            <Link href={`/cases/${c.caseNumber}`} className="underline">
              {c.caseNumber}
            </Link>{" "}
            / Inventory
          </p>
          <h1 className="font-display text-3xl">Evidence inventory</h1>
          <p className="text-slate-600">
            Explore items in this investigation. Audit flags when locker index differs from the last
            chain-of-custody location.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/cases/${encodeURIComponent(c.caseNumber)}/inventory.csv`}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            Export CSV
          </a>
          <Link
            href={`/cases/${c.caseNumber}`}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            Back to case
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <span className="rounded-full bg-slate-200 px-3 py-1">{evidence.length} items</span>
        <span
          className={`rounded-full px-3 py-1 ${
            mismatches ? "bg-amber-100 text-amber-950" : "bg-emerald-100 text-emerald-900"
          }`}
        >
          {mismatches} locker audit flag{mismatches === 1 ? "" : "s"}
        </span>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3">Evidence #</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2 pr-3">Tags</th>
                <th className="py-2 pr-3">Locker index</th>
                <th className="py-2 pr-3">Last COC location</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Submission</th>
                <th className="py-2">Exams</th>
              </tr>
            </thead>
            <tbody>
              {evidence.map((e) => {
                const last = e.custodyEvents[0]?.locationPurpose || null;
                const flag = lockerMismatch(e.location?.name, last);
                return (
                  <tr
                    key={e.id}
                    className={`border-t border-slate-100 align-top ${flag ? "bg-amber-50/70" : ""}`}
                  >
                    <td className="py-2 pr-3">
                      <Link href={`/evidence/${e.evidenceNumber}`} className="text-teal-900 underline">
                        {e.evidenceNumber}
                      </Link>
                      {flag ? (
                        <div className="text-xs font-medium text-amber-800">Audit flag</div>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3">
                      {labelDeviceType(e.deviceType)}
                      <div className="text-xs text-slate-500">
                        {[e.manufacturer, e.model].filter(Boolean).join(" ") || "—"}
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-xs">
                      <div>P: {e.propertyTag || "—"}</div>
                      <div>S: {e.serviceTag || "—"}</div>
                    </td>
                    <td className="py-2 pr-3">{e.location?.name || "—"}</td>
                    <td className="py-2 pr-3">
                      {last || "—"}
                      {e.custodyEvents[0] ? (
                        <div className="text-xs text-slate-500">
                          {fmtDate(e.custodyEvents[0].eventDate)}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3">{LAB_STATUS_LABELS[e.labStatus]}</td>
                    <td className="py-2 pr-3">{e.submission?.label || "Initial"}</td>
                    <td className="py-2">{e.examinations.length}</td>
                  </tr>
                );
              })}
              {evidence.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-slate-500">
                    No evidence items.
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
