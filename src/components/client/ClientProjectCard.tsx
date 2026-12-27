import React from 'react';
import { ArrowRight, CheckCircle2, CheckSquare, Clock } from 'lucide-react';
import { formatShortDate } from '../../modules/tasks/types';

export function projectStatusClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'ON_HOLD':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function formatDeliveryPill(
  remainingDays?: number | null,
  deliveryState?: string
): { label: string; className: string } {
  if (deliveryState === 'COMPLETED') {
    return {
      label: 'Delivered / Completed',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (remainingDays === null || remainingDays === undefined) {
    return {
      label: 'No Target Date',
      className: 'bg-slate-100 text-slate-600 border-slate-200'
    };
  }
  if (remainingDays < 0) {
    const overdue = Math.abs(remainingDays);
    return {
      label: `Overdue by ${overdue} Day${overdue === 1 ? '' : 's'}`,
      className: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  if (remainingDays === 0) {
    return {
      label: 'Due Today',
      className: 'bg-amber-50 text-amber-800 border-amber-300'
    };
  }
  if (remainingDays <= 7) {
    return {
      label: `${remainingDays} Day${remainingDays === 1 ? '' : 's'} Left • Due Soon`,
      className: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  return {
    label: `${remainingDays} Day${remainingDays === 1 ? '' : 's'} Left`,
    className: 'bg-blue-50 text-blue-700 border-blue-200'
  };
}

function toUtcDayMs(value?: string | Date | null): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function computeTimelineFallback(p: any): {
  totalDays: number | null;
  elapsedDays: number | null;
  remainingDays: number | null;
  timeElapsedPercent: number;
  deliveryState: string;
} {
  if (
    p.remainingDays !== null &&
    p.remainingDays !== undefined &&
    p.deliveryState &&
    p.deliveryState !== 'NO_TARGET_DATE'
  ) {
    return {
      totalDays: p.totalDays ?? null,
      elapsedDays: p.elapsedDays ?? null,
      remainingDays: Number(p.remainingDays),
      timeElapsedPercent: Number(p.timeElapsedPercent ?? 0),
      deliveryState: p.deliveryState
    };
  }

  const dayMs = 86400000;
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const endMs = toUtcDayMs(p.expectedEndDate);
  const startMs = toUtcDayMs(p.startDate) ?? todayMs;

  if (endMs === null) {
    return {
      totalDays: null,
      elapsedDays: null,
      remainingDays: null,
      timeElapsedPercent: p.status === 'COMPLETED' ? 100 : 0,
      deliveryState: p.status === 'COMPLETED' ? 'COMPLETED' : 'NO_TARGET_DATE'
    };
  }

  const totalDays = Math.max(1, Math.round((endMs - startMs) / dayMs));
  const rawElapsed = Math.round((todayMs - startMs) / dayMs);
  const elapsedDays = Math.max(0, Math.min(totalDays, rawElapsed));
  const remainingDays = Math.round((endMs - todayMs) / dayMs);
  const timeElapsedPercent = Math.round((elapsedDays / totalDays) * 1000) / 10;

  let deliveryState = 'ON_TRACK';
  if (p.status === 'COMPLETED') {
    deliveryState = 'COMPLETED';
  } else if (remainingDays < 0) {
    deliveryState = 'OVERDUE';
  } else if (remainingDays <= 7) {
    deliveryState = 'DUE_SOON';
  }

  return {
    totalDays,
    elapsedDays,
    remainingDays,
    timeElapsedPercent,
    deliveryState
  };
}

export function computeMilestoneBreakdown(p: any) {
  const list = Array.isArray(p.milestones) ? p.milestones : null;
  const total = list ? list.length : Number(p.milestonesCount || 0);
  const completed = list
    ? list.filter((m: any) => m.status === 'COMPLETED').length
    : Number(p.completedMilestonesCount || 0);
  const inProgress = list
    ? list.filter((m: any) => m.status === 'IN_PROGRESS').length
    : Number(p.inProgressMilestonesCount || 0);
  const todo = list
    ? list.filter((m: any) => m.status !== 'COMPLETED' && m.status !== 'IN_PROGRESS').length
    : p.todoMilestonesCount !== undefined
      ? Number(p.todoMilestonesCount)
      : Math.max(0, total - completed - inProgress);

  const donePct = total > 0 ? Math.round((completed / total) * 1000) / 10 : 0;
  const inProgressPct = total > 0 ? Math.round((inProgress / total) * 1000) / 10 : 0;
  const todoPct = total > 0 ? Math.max(0, Math.round((100 - donePct - inProgressPct) * 10) / 10) : 0;
  const pendingPct = total > 0 ? Math.max(0, Math.round((100 - donePct) * 10) / 10) : 0;

  return {
    total,
    completed,
    inProgress,
    todo,
    pending: Math.max(0, total - completed),
    donePct,
    inProgressPct,
    todoPct,
    pendingPct
  };
}

interface ClientProjectCardProps {
  project: any;
  onSelect: (projectId: string) => void;
}

export const ClientProjectCard: React.FC<ClientProjectCardProps> = ({ project: p, onSelect }) => {
  const ms = computeMilestoneBreakdown(p);
  const tl = computeTimelineFallback(p);
  const deliveryPill = formatDeliveryPill(tl.remainingDays, tl.deliveryState);

  return (
    <div
      onClick={() => onSelect(p.id)}
      className="bg-white border border-slate-200 hover:border-blue-400 p-4 cursor-pointer transition-colors space-y-3.5 shadow-2xs"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-bold">
              {p.code}
            </span>
            <span className={`px-2 py-0.5 text-[10px] font-bold border ${deliveryPill.className}`}>
              {deliveryPill.label}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 mt-1.5">{p.name}</h3>
        </div>
        <span className={`px-2 py-0.5 text-[10px] font-bold border shrink-0 ${projectStatusClass(p.status)}`}>
          {p.status}
        </span>
      </div>

      {p.description && <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>}

      {/* Milestone Progress Bar */}
      <div className="p-2.5 bg-slate-50 border border-slate-200 space-y-1.5 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-1 font-semibold">
          <span className="text-slate-700">
            Milestones ({ms.completed}/{ms.total})
          </span>
          <span className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="text-emerald-700">{ms.donePct}% Done</span>
            <span className="text-slate-300">•</span>
            <span className="text-blue-700">{ms.inProgressPct}% In Progress</span>
            <span className="text-slate-300">•</span>
            <span className="text-amber-700">{ms.todoPct}% To Do</span>
          </span>
        </div>
        <div className="w-full h-2.5 bg-amber-100 overflow-hidden flex">
          {ms.donePct > 0 && (
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, ms.donePct))}%` }}
              title={`Completed: ${ms.completed} (${ms.donePct}%)`}
            />
          )}
          {ms.inProgressPct > 0 && (
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, ms.inProgressPct))}%` }}
              title={`In Progress: ${ms.inProgress} (${ms.inProgressPct}%)`}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-emerald-600 inline-block" />
            {ms.completed} Completed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-blue-500 inline-block" />
            {ms.inProgress} In Progress
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-amber-400 inline-block" />
            {ms.todo} Pending (To Do)
          </span>
        </div>
      </div>

      {/* Expected Delivery Countdown Bar */}
      {(p.startDate || p.expectedEndDate) && (
        <div className="p-2.5 bg-blue-50/40 border border-blue-100 space-y-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
            <span>
              {p.startDate ? `Start: ${formatShortDate(p.startDate)}` : 'Active'}
              {p.expectedEndDate ? ` → Due: ${formatShortDate(p.expectedEndDate)}` : ''}
            </span>
            {tl.totalDays !== null && (
              <span className="font-semibold text-slate-800">
                {tl.elapsedDays ?? 0} / {tl.totalDays} Days Elapsed
                {tl.remainingDays !== null && tl.remainingDays >= 0
                  ? ` • ${tl.remainingDays} Left`
                  : ''}
              </span>
            )}
          </div>
          {tl.totalDays !== null && (
            <div className="w-full h-1.5 bg-slate-200 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  tl.deliveryState === 'OVERDUE'
                    ? 'bg-rose-600'
                    : tl.deliveryState === 'DUE_SOON'
                      ? 'bg-amber-500'
                      : 'bg-blue-600'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, tl.timeElapsedPercent ?? 0))}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Project Milestones List */}
      <div className="pt-2 border-t border-slate-100 space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Milestones ({(p.milestones || []).length})
        </p>
        {!p.milestones || p.milestones.length === 0 ? (
          <p className="text-[11px] text-slate-400 italic">No milestones added yet.</p>
        ) : (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {p.milestones.map((m: any) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 px-2 py-1 bg-slate-50 border border-slate-200 text-[11px]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {m.status === 'COMPLETED' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                  <span className="font-medium text-slate-800 truncate">{m.title}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {m.dueDate && (
                    <span className="text-[10px] text-slate-400">{formatShortDate(m.dueDate)}</span>
                  )}
                  <span className={`px-1.5 py-0.5 text-[9px] font-bold border ${projectStatusClass(m.status)}`}>
                    {m.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 mr-0.5">
            <CheckSquare className="w-3 h-3 text-slate-400" />
            Tasks:
          </span>
          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
            Total: {p.tasksCount ?? 0}
          </span>
          <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200">
            Pending: {p.pendingTasksCount ?? 0}
          </span>
          <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
            Done: {p.completedTasksCount ?? 0}
          </span>
        </div>

        <span className="text-blue-700 font-semibold flex items-center gap-1">
          <span>View Project</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
};
