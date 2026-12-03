import { CaseStatus, TaskStatus, TaskType } from "@prisma/client";
import {
  completeTaskAction,
  startTaskAction,
  updateCaseStatusAction,
} from "@/app/actions/cases";
import { Button, Field, TextInput } from "@/components/Field";
import { REVIEW_TASKS, TASK_LABELS, TASK_ORDER, TASK_STATUS_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

type TaskRow = {
  id: string;
  type: TaskType;
  status: TaskStatus;
  notes: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  completedBy: { name: string } | null;
};

function toLocalInput(d?: Date | null) {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function currentTaskLabel(tasks: { type: TaskType; status: TaskStatus }[], closed?: boolean) {
  const byType = new Map(tasks.map((t) => [t.type, t]));
  for (const type of TASK_ORDER) {
    const t = byType.get(type);
    if (!t || t.status !== TaskStatus.COMPLETED) return TASK_LABELS[type];
  }
  return closed ? "Closed" : "Complete";
}

export function CaseProgressBar({
  caseNumber,
  tasks,
  isLab,
  canActOnReviews,
  isAssigneeExaminer,
  caseStatus,
}: {
  caseNumber: string;
  tasks: TaskRow[];
  isLab: boolean;
  canActOnReviews: boolean;
  isAssigneeExaminer: boolean;
  caseStatus: CaseStatus;
}) {
  const byType = new Map(tasks.map((t) => [t.type, t]));
  const ordered = TASK_ORDER.map((type) => byType.get(type)).filter(Boolean) as TaskRow[];
  const completed = ordered.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const currentIdx = ordered.findIndex((t) => t.status !== TaskStatus.COMPLETED);
  const pct = ordered.length ? Math.round((completed / ordered.length) * 100) : 0;
  const reviewsDone =
    byType.get(TaskType.TECHNICAL_REVIEW)?.status === TaskStatus.COMPLETED &&
    byType.get(TaskType.ADMIN_REVIEW)?.status === TaskStatus.COMPLETED;

  return (
    <details className="group rounded border border-slate-200 bg-white open:shadow-sm">
      <summary className="cursor-pointer list-none p-4 marker:content-none [&::-webkit-details-marker]:hidden">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium text-slate-800">
            Case progress
            <span className="ml-2 font-normal text-slate-500">
              (click for task times & actions)
            </span>
          </span>
          <span className="text-slate-500">
            {completed}/{ordered.length} · {pct}% · Current:{" "}
            <strong className="text-slate-800">
              {currentTaskLabel(tasks, caseStatus === CaseStatus.CLOSED)}
            </strong>
          </span>
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded bg-slate-100">
          <div className="h-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ol className="grid gap-2 sm:grid-cols-7">
          {TASK_ORDER.map((type, idx) => {
            const t = byType.get(type);
            const status = t?.status || TaskStatus.PENDING;
            const done = status === TaskStatus.COMPLETED;
            const current = idx === currentIdx;
            const tone = done
              ? "border-emerald-600 bg-emerald-100 text-emerald-950"
              : current || status === TaskStatus.IN_PROGRESS
                ? "border-amber-500 bg-amber-50 text-amber-950"
                : "border-rose-400 bg-rose-50 text-rose-950";
            return (
              <li key={type} className={`rounded border px-2 py-2 text-center text-xs ${tone}`}>
                <div className="font-medium leading-tight">{TASK_LABELS[type]}</div>
                <div className="mt-1">
                  {done ? "Complete" : current || status === TaskStatus.IN_PROGRESS ? "Current" : "Not started"}
                </div>
              </li>
            );
          })}
        </ol>
      </summary>

      <div className="space-y-3 border-t border-slate-100 px-4 pb-4 pt-3">
        {ordered.map((t) => {
          const isReview = REVIEW_TASKS.includes(t.type);
          const canAct = isLab && (!isReview || canActOnReviews);
          const notDone = t.status !== TaskStatus.COMPLETED;
          return (
            <div key={t.id} className="rounded border border-slate-100 p-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{TASK_LABELS[t.type]}</p>
                  <p className="text-slate-500">
                    {TASK_STATUS_LABELS[t.status]}
                    {t.completedBy ? ` · ${t.completedBy.name}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Start: {fmtDate(t.startedAt)} · Complete: {fmtDate(t.completedAt)}
                  </p>
                  {t.notes ? <p className="mt-1 text-slate-600">{t.notes}</p> : null}
                  {isReview && isAssigneeExaminer ? (
                    <p className="mt-1 text-xs text-amber-700">
                      Peer review only — another examiner must complete this.
                    </p>
                  ) : null}
                </div>
              </div>
              {canAct && notDone ? (
                <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                  <form
                    action={async (fd) => {
                      "use server";
                      await startTaskAction(caseNumber, t.type, fd);
                    }}
                    className="space-y-2"
                  >
                    <Field label="Start date / time">
                      <TextInput
                        name="startedAt"
                        type="datetime-local"
                        defaultValue={toLocalInput(t.startedAt) || toLocalInput(new Date())}
                      />
                    </Field>
                    <Button type="submit" variant="secondary">
                      {t.status === TaskStatus.IN_PROGRESS ? "Update start" : "Start task"}
                    </Button>
                  </form>
                  <form
                    action={async (fd) => {
                      "use server";
                      await completeTaskAction(caseNumber, t.type, fd);
                    }}
                    className="space-y-2"
                  >
                    <Field label="Completion date / time">
                      <TextInput
                        name="completedAt"
                        type="datetime-local"
                        defaultValue={toLocalInput(new Date())}
                      />
                    </Field>
                    <Field label="Notes">
                      <TextInput name="notes" defaultValue={t.notes || ""} />
                    </Field>
                    <Button type="submit">Complete task</Button>
                  </form>
                </div>
              ) : null}
            </div>
          );
        })}

        {isLab && caseStatus !== CaseStatus.CLOSED && reviewsDone ? (
          <form
            action={async () => {
              "use server";
              await updateCaseStatusAction(caseNumber, CaseStatus.CLOSED);
            }}
          >
            <Button type="submit">Close case</Button>
          </form>
        ) : null}
      </div>
    </details>
  );
}
