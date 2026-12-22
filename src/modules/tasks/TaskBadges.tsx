import React from 'react';
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TaskPriority,
  TaskStatus,
  TaskUserRef,
  formatUserName,
  getUserInitials
} from './types';

export const TaskStatusBadge: React.FC<{ status: TaskStatus; compact?: boolean }> = ({
  status,
  compact = false
}) => {
  const meta = TASK_STATUS_META[status] || TASK_STATUS_META.TODO;
  return (
    <span
      className={`inline-flex items-center gap-1.5 border font-semibold uppercase tracking-wide whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.badge}`}
    >
      <span className={`w-1.5 h-1.5 shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
};

export const TaskPriorityBadge: React.FC<{ priority: TaskPriority; compact?: boolean }> = ({
  priority,
  compact = false
}) => {
  const meta = TASK_PRIORITY_META[priority] || TASK_PRIORITY_META.MEDIUM;
  return (
    <span
      className={`inline-flex items-center gap-1.5 border font-semibold uppercase tracking-wide whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.badge}`}
    >
      <span className={`w-1.5 h-1.5 shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
};

export const TaskUserChip: React.FC<{
  user?: TaskUserRef | null;
  fallback?: string;
  size?: 'sm' | 'md';
  tone?: 'blue' | 'slate';
}> = ({ user, fallback = 'Unassigned', size = 'sm', tone = 'blue' }) => {
  const name = formatUserName(user, fallback);
  const avatarTone =
    tone === 'blue'
      ? 'bg-blue-600 text-white border-blue-700'
      : 'bg-slate-200 text-slate-700 border-slate-300';
  return (
    <div className="inline-flex items-center gap-2 min-w-0">
      <div
        className={`shrink-0 flex items-center justify-center font-bold border ${avatarTone} ${
          size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-[11px]'
        }`}
        title={user?.email || name}
      >
        {getUserInitials(user)}
      </div>
      <span className={`truncate font-medium text-slate-700 ${size === 'sm' ? 'text-xs' : 'text-[13px]'}`}>
        {name}
      </span>
    </div>
  );
};
