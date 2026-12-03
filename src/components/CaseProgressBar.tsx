import { TaskStatus, TaskType } from "@prisma/client";
import { TASK_LABELS, TASK_ORDER } from "@/lib/constants";

type TaskLite = {
  type: TaskType;
  status: TaskStatus;
};

export function CaseProgressBar({ tasks }: { tasks: TaskLite[] }) {
  const byType = new Map(tasks.map((t) => [t.type, t]));
  const ordered = TASK_ORDER.map((type) => byType.get(type)).filter(Boolean) as TaskLite[];
  const completed = ordered.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const currentIdx = ordered.findIndex(
    (t) => t.status === TaskStatus.IN_PROGRESS || t.status === TaskStatus.PENDING
  );
  const activeIdx = currentIdx === -1 ? ordered.length - 1 : currentIdx;
  const pct = ordered.length ? Math.round((completed / ordered.length) * 100) : 0;

  return (
    <div className="rounded border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-800">Case progress</span>
        <span className="text-slate-500">
          {completed}/{ordered.length} tasks · {pct}%
        </span>
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded bg-slate-100">
        <div className="h-full bg-teal-700 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ol className="grid gap-2 sm:grid-cols-7">
        {TASK_ORDER.map((type, idx) => {
          const t = byType.get(type);
          const status = t?.status || TaskStatus.PENDING;
          const done = status === TaskStatus.COMPLETED;
          const current = idx === activeIdx && !done;
          return (
            <li
              key={type}
              className={`rounded border px-2 py-2 text-center text-xs ${
                done
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : current
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              <div className="font-medium leading-tight">{TASK_LABELS[type]}</div>
              <div className="mt-1 capitalize">{done ? "Done" : current ? "Current" : "Pending"}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
