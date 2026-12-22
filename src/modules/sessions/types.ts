export interface SessionUserRef {
  id: string;
  firstName: string;
  lastName?: string | null;
  fullName?: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive?: boolean;
  lastLoginAt?: string | null;
  parentUserId?: string | null;
  parentUser?: {
    id: string;
    firstName: string;
    lastName?: string | null;
    email: string;
  } | null;
  roles?: Array<string | { id: string; name: string; code: string }>;
  roleDetails?: Array<{ id: string; name: string; code: string }>;
  roleIds?: string[];
  subUsersCount?: number;
  branch?: string | { id: string; name: string } | null;
  branchId?: string | null;
}

export interface SessionRecord {
  id: string;
  userId?: string;
  loginAt: string;
  logoutAt?: string | null;
  durationMinutes?: number | null;
  formattedDuration?: string | null;
  elapsedMinutes?: number | null;
  formattedElapsed?: string | null;
  isActive: boolean;
  logoutType?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  user?: SessionUserRef | null;
}

export interface CalendarUserSummary {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  firstLoginAt?: string | null;
  lastLogoutAt?: string | null;
  totalMinutes: number;
  formattedDuration?: string | null;
  hasActiveSession: boolean;
  sessionsCount: number;
  sessions: SessionRecord[];
}

export interface CalendarDayEntry {
  date: string; // YYYY-MM-DD
  totalUsersLoggedIn: number;
  users: CalendarUserSummary[];
}

export interface CalendarResponseData {
  filter: {
    month?: string | null;
    fromDate?: string | null;
    toDate?: string | null;
    userId?: string | null;
  };
  totalDaysWithActivity: number;
  calendar: CalendarDayEntry[];
}

export interface SessionPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HierarchyNode extends SessionUserRef {
  children?: HierarchyNode[];
  subUsers?: HierarchyNode[];
}

export function getDisplayName(
  u?: { firstName?: string | null; lastName?: string | null; fullName?: string | null; email?: string | null } | null,
  fallback = 'Unknown User'
): string {
  if (!u) return fallback;
  if (u.fullName && u.fullName.trim()) return u.fullName.trim();
  const combined = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  return combined || u.email || fallback;
}

export function getInitials(
  u?: { firstName?: string | null; lastName?: string | null; fullName?: string | null; email?: string | null } | null
): string {
  const name = getDisplayName(u, '?');
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function formatRoleLabel(role: string | { id: string; name: string; code: string }): string {
  return typeof role === 'string' ? role : role.name || role.code;
}

export function getCurrentMonthValue(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function formatMonthHeading(month: string): string {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric'
  });
}

export function formatDateHeading(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const d = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function formatDateTimeFull(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function formatMinutesDuration(minutes?: number | null, fallback = '—'): string {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) return fallback;
  const total = Math.max(0, Math.round(Number(minutes)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getLogoutTypeBadgeClass(logoutType?: string | null): string {
  const t = (logoutType || '').toUpperCase();
  if (t === 'MANUAL') return 'bg-slate-100 text-slate-700 border-slate-200';
  if (t === 'FORCED') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (t === 'EXPIRED' || t === 'TIMEOUT' || t === 'AUTO') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-50 text-slate-600 border-slate-200';
}

export function extractSessionsListPayload(raw: any): {
  items: SessionRecord[];
  pagination: SessionPagination;
} {
  const payload = raw?.data ?? raw ?? {};
  const items: SessionRecord[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload.sessions)
        ? payload.sessions
        : Array.isArray(payload.data)
          ? payload.data
          : [];

  const pg = payload.pagination || payload.meta || {};
  const total = Number(pg.total ?? items.length);
  const limit = Number(pg.limit ?? 50);
  const page = Number(pg.page ?? 1);
  const totalPages = Number(pg.totalPages ?? Math.max(1, Math.ceil(total / Math.max(1, limit))));

  return {
    items,
    pagination: { page, limit, total, totalPages }
  };
}

export function extractHierarchyRoots(raw: any): HierarchyNode[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.tree)) return raw.tree;
  if (Array.isArray(raw.roots)) return raw.roots;
  if (Array.isArray(raw.nodes)) return raw.nodes;
  if (Array.isArray(raw.users)) return raw.users;
  if (typeof raw === 'object' && raw.id) return [raw as HierarchyNode];
  return [];
}

export function getNodeChildren(node: HierarchyNode): HierarchyNode[] {
  if (Array.isArray(node.children)) return node.children;
  if (Array.isArray(node.subUsers)) return node.subUsers;
  return [];
}

export function getApiError(err: any, fallback = 'Operation failed'): string {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const msgs = data.errors
      .map((e: any) => (typeof e === 'string' ? e : e?.message || e?.msg))
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join(' ');
  }
  return data?.message || data?.error || err?.message || fallback;
}
