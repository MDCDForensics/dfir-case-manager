import { CaseStatus } from "@prisma/client";
import { STATUS_LABELS } from "@/lib/constants";

const tones: Record<CaseStatus, string> = {
  SUBMITTED: "bg-amber-100 text-amber-900",
  ASSIGNED: "bg-sky-100 text-sky-900",
  IN_PROGRESS: "bg-indigo-100 text-indigo-900",
  REVIEW: "bg-violet-100 text-violet-900",
  CLOSED: "bg-emerald-100 text-emerald-900",
};

export function StatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${tones[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
