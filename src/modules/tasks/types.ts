import type { AttachmentMeta, SelectedAttachmentFile } from '../../utils/fileUpload';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskScope = 'all' | 'my' | 'team';

export interface TaskUserRef {
  id: string;
  firstName: string;
  lastName?: string | null;
  email: string;
  isActive?: boolean;
  roles?: string[];
}

export interface TaskMilestoneRef {
  id: string;
  title: string;
  status?: string;
  dueDate?: string | null;
}

export interface TaskClientRef {
  id: string;
  companyName: string;
  contactName?: string | null;
  email?: string;
  userId?: string;
}

/**
 * Resolves the effective Assignee shown in UI:
 * - Admin/Staff task created for a Client (source === 'INTERNAL' && client) -> displays the Client.
 * - Client-created request (source === 'CLIENT') -> displays the assigned Master Admin.
 * - Internal Staff task -> displays the assigned Staff member.
 */
export function resolveTaskDisplayAssignee(task?: {
  source?: 'INTERNAL' | 'CLIENT' | string;
  assignedTo?: TaskUserRef | null;
  client?: { id: string; companyName: string; contactName?: string | null; email?: string } | null;
} | null): TaskUserRef | null {
  if (!task) return null;
  if (task.source === 'INTERNAL' && task.client) {
    const label = task.client.companyName || task.client.contactName || 'Client';
    return {
      id: task.client.id,
      firstName: label,
      lastName: task.client.contactName && task.client.contactName !== label ? `(${task.client.contactName})` : '',
      email: task.client.email || '',
      roles: ['CLIENT']
    };
  }
  return task.assignedTo || null;
}

export function isTaskAssignedToClient(task?: {
  source?: 'INTERNAL' | 'CLIENT' | string;
  client?: { id: string } | null;
} | null): boolean {
  return Boolean(task && task.source === 'INTERNAL' && task.client);
}

export interface TaskComment {
  id: string;
  taskId?: string;
  action?: string;
  comment: string;
  body?: string;
  isInternal?: boolean;
  createdAt: string;
  attachments?: AttachmentMeta[];
  user?: TaskUserRef | null;
  author?: TaskUserRef | null;
  createdBy?: TaskUserRef | null;
}

export interface TaskActivity {
  id: string;
  action?: string;
  type?: string;
  description?: string;
  message?: string;
  details?: string;
  oldStatus?: string | null;
  newStatus?: string | null;
  createdAt: string;
  user?: TaskUserRef | null;
  actor?: TaskUserRef | null;
  performedBy?: TaskUserRef | null;
  createdBy?: TaskUserRef | null;
}

export interface TaskItem {
  id: string;
  taskNumber: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  taskDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  remarks?: string | null;
  assignedToId?: string | null;
  createdById?: string | null;
  clientId?: string | null;
  projectId?: string | null;
  milestoneId?: string | null;
  source?: 'INTERNAL' | 'CLIENT';
  isClientVisible?: boolean;
  createdAt?: string;
  updatedAt?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  canChangeStatus?: boolean;
  canCancel?: boolean;
  createdBy?: TaskUserRef | null;
  assignedTo?: TaskUserRef | null;
  client?: { id: string; companyName: string; contactName?: string | null } | null;
  project?: { id: string; code: string; name: string; status?: string } | null;
  milestone?: TaskMilestoneRef | null;
  _count?: {
    comments?: number;
    attachments?: number;
  };
  attachments?: AttachmentMeta[];
  comments?: TaskComment[];
  activities?: TaskActivity[];
  timeline?: TaskActivity[];
  history?: TaskActivity[];
  logs?: TaskActivity[];
}

export interface TaskPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TaskSummary {
  totalVisible: number;
  myTasks: number;
  subUserTasks: number;
  subUsersCount: number;
  overdue: number;
  byStatus: {
    TODO: number;
    IN_PROGRESS: number;
    ON_HOLD: number;
    COMPLETED: number;
    CANCELLED: number;
  };
}

export interface TaskFormPayload {
  title: string;
  description?: string;
  priority: TaskPriority;
  status: TaskStatus;
  taskDate?: string | null;
  dueDate?: string | null;
  assignedToId?: string;
  projectId?: string | null;
  milestoneId?: string | null;
  clientId?: string | null;
  isClientVisible?: boolean;
  remarks?: string;
  attachments?: SelectedAttachmentFile[];
}

export const TASK_STATUSES: TaskStatus[] = [
  'TODO',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED'
];

export const TASK_PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const TASK_STATUS_META: Record<
  TaskStatus,
  {
    label: string;
    badge: string;
    dot: string;
    borderTop: string;
    headerBg: string;
    text: string;
  }
> = {
  TODO: {
    label: 'To Do',
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    dot: 'bg-slate-500',
    borderTop: 'border-t-slate-500',
    headerBg: 'bg-slate-50',
    text: 'text-slate-700'
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-600',
    borderTop: 'border-t-blue-600',
    headerBg: 'bg-blue-50/60',
    text: 'text-blue-700'
  },
  ON_HOLD: {
    label: 'On Hold',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
    borderTop: 'border-t-amber-500',
    headerBg: 'bg-amber-50/60',
    text: 'text-amber-700'
  },
  COMPLETED: {
    label: 'Completed',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
    borderTop: 'border-t-emerald-600',
    headerBg: 'bg-emerald-50/60',
    text: 'text-emerald-700'
  },
  CANCELLED: {
    label: 'Cancelled',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    borderTop: 'border-t-rose-500',
    headerBg: 'bg-rose-50/60',
    text: 'text-rose-700'
  }
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  {
    label: string;
    badge: string;
    borderLeft: string;
    dot: string;
  }
> = {
  LOW: {
    label: 'Low',
    badge: 'bg-slate-50 text-slate-600 border-slate-200',
    borderLeft: 'border-l-slate-400',
    dot: 'bg-slate-400'
  },
  MEDIUM: {
    label: 'Medium',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    borderLeft: 'border-l-blue-500',
    dot: 'bg-blue-500'
  },
  HIGH: {
    label: 'High',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    borderLeft: 'border-l-amber-500',
    dot: 'bg-amber-500'
  },
  URGENT: {
    label: 'Urgent',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    borderLeft: 'border-l-rose-600',
    dot: 'bg-rose-600'
  }
};

export function formatUserName(user?: TaskUserRef | null, fallback = 'Unassigned'): string {
  if (!user) return fallback;
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return name || user.email || fallback;
}

export function getUserInitials(user?: TaskUserRef | null): string {
  if (!user) return '?';
  const f = (user.firstName || '').trim().charAt(0);
  const l = (user.lastName || '').trim().charAt(0);
  const combined = `${f}${l}`.toUpperCase();
  if (combined) return combined;
  return (user.email || '?').charAt(0).toUpperCase();
}

function parseDateOnlyParts(iso?: string | null): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/.exec(iso.trim());
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const parts = parseDateOnlyParts(iso);
  const d = parts ? new Date(parts.y, parts.m - 1, parts.d) : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getTodayDateInputValue(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const parts = parseDateOnlyParts(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (parts) {
    return `${parts.y}-${pad(parts.m)}-${pad(parts.d)}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isTaskOverdue(task: Pick<TaskItem, 'status' | 'dueDate'>): boolean {
  if (!task.dueDate) return false;
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < Date.now();
}

export function getRelativeDueLabel(task: Pick<TaskItem, 'status' | 'dueDate'>): string | null {
  if (!task.dueDate) return null;
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') return null;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return null;
  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const absMins = Math.max(1, Math.floor(Math.abs(diffMs) / 60000));
  const absHours = Math.floor(Math.abs(diffMs) / 3600000);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const calDayDiff = Math.round((startOfDueDay - startOfToday) / 86400000);

  if (diffMs < 0) {
    if (absMins < 60) return `${absMins}m overdue`;
    if (absHours < 24) return `${absHours}h overdue`;
    return `${Math.max(1, Math.abs(calDayDiff) || Math.floor(absHours / 24))}d overdue`;
  }
  if (absMins < 60) return `Due in ${absMins}m`;
  if (absHours < 24 && calDayDiff === 0) return `Due in ${absHours}h`;
  if (calDayDiff === 1) return 'Due tomorrow';
  if (calDayDiff > 1 && calDayDiff <= 7) return `Due in ${calDayDiff}d`;
  return null;
}

export function getApiErrorMessage(err: any, fallback = 'Something went wrong'): string {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const messages = data.errors
      .map((e: any) => (typeof e === 'string' ? e : e?.message || e?.msg))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }
  return data?.message || data?.error || err?.message || fallback;
}
