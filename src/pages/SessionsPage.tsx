import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ListChecks,
  History,
  Radio,
  GitBranch,
  Clock,
  Users,
  Activity,
  CheckCircle2,
  AlertCircle,
  X,
  LogOut,
  Loader2
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  CalendarResponseData,
  HierarchyNode,
  SessionRecord,
  SessionUserRef,
  extractHierarchyRoots,
  extractSessionsListPayload,
  formatDateTimeFull,
  formatMinutesDuration,
  getApiError,
  getCurrentMonthValue,
  getDisplayName
} from '../modules/sessions/types';
import { SessionCalendarView } from '../modules/sessions/SessionCalendarView';
import { SessionLogsView } from '../modules/sessions/SessionLogsView';
import { LiveSessionsView } from '../modules/sessions/LiveSessionsView';
import { HierarchyTreeView } from '../modules/sessions/HierarchyTreeView';

type SessionsTab = 'calendar' | 'logs' | 'my-history' | 'live' | 'hierarchy';

function resolveTabFromPath(pathname: string): SessionsTab {
  if (pathname.endsWith('/logs')) return 'logs';
  if (pathname.endsWith('/my-history')) return 'my-history';
  if (pathname.endsWith('/live')) return 'live';
  if (pathname.endsWith('/hierarchy')) return 'hierarchy';
  return 'calendar';
}

export const SessionsPage: React.FC = () => {
  const { user, sessionId, loginAt, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<SessionsTab>(() => resolveTabFromPath(location.pathname));

  useEffect(() => {
    setActiveTab(resolveTabFromPath(location.pathname));
  }, [location.pathname]);

  const switchTab = (tab: SessionsTab) => {
    setActiveTab(tab);
    if (tab === 'calendar') navigate('/sessions', { replace: true });
    else navigate(`/sessions/${tab}`, { replace: true });
  };

  const isSuperAdmin = Boolean(user?.roles?.includes('SUPER_ADMIN'));
  const canQueryAllUsers = isSuperAdmin || hasPermission('SETTINGS', 'VIEW');

  // ------------------------------------------------------------------
  // Toast Notifications
  // ------------------------------------------------------------------
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // ------------------------------------------------------------------
  // Force Logout Confirmation Modal State
  // ------------------------------------------------------------------
  const [forceTarget, setForceTarget] = useState<{ session: SessionRecord; userLabel: string } | null>(null);

  // ------------------------------------------------------------------
  // Sub-users & Accessible Users for Dropdowns
  // ------------------------------------------------------------------
  const { data: subUsers = [], isSuccess: subUsersLoaded } = useQuery<SessionUserRef[]>({
    queryKey: ['mySubUsers'],
    queryFn: async () => {
      try {
        const res = await api.get('/auth/users/sub-users');
        return Array.isArray(res.data?.data) ? res.data.data : [];
      } catch {
        return [];
      }
    }
  });

  const { data: allCompanyUsers = [] } = useQuery<SessionUserRef[]>({
    queryKey: ['systemUsers'],
    enabled: canQueryAllUsers,
    retry: false,
    queryFn: async () => {
      try {
        const res = await api.get('/auth/users');
        return Array.isArray(res.data?.data) ? res.data.data : [];
      } catch {
        return [];
      }
    }
  });

  const availableUsers = useMemo<SessionUserRef[]>(() => {
    const map = new Map<string, SessionUserRef>();
    if (user) {
      map.set(user.id, {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatarUrl: user.avatarUrl
      });
    }
    subUsers.forEach((u) => {
      if (u?.id && !map.has(u.id)) map.set(u.id, u);
    });
    allCompanyUsers.forEach((u) => {
      if (u?.id && !map.has(u.id)) map.set(u.id, u);
    });
    return Array.from(map.values()).sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
  }, [user, subUsers, allCompanyUsers]);

  const hasTeamAccess = isSuperAdmin || subUsers.length > 0 || (user?.subUsersCount ?? 0) > 0;
  const canForceLogout = isSuperAdmin || subUsers.length > 0 || (user?.subUsersCount ?? 0) > 0;

  // Redirect regular employees who navigate directly to /sessions/hierarchy without team access
  useEffect(() => {
    if (subUsersLoaded && activeTab === 'hierarchy' && !hasTeamAccess) {
      setActiveTab('calendar');
      navigate('/sessions', { replace: true });
    }
  }, [subUsersLoaded, activeTab, hasTeamAccess, navigate]);

  // ------------------------------------------------------------------
  // Calendar Filters & Query (GET /api/v1/sessions/calendar)
  // ------------------------------------------------------------------
  const [calFilterMode, setCalFilterMode] = useState<'month' | 'range'>('month');
  const [calMonth, setCalMonth] = useState<string>(getCurrentMonthValue);
  const [calFromDate, setCalFromDate] = useState<string>('');
  const [calToDate, setCalToDate] = useState<string>('');
  const [calUserId, setCalUserId] = useState<string>('');

  const calHasInvalidRange =
    calFilterMode === 'range' && Boolean(calFromDate) && Boolean(calToDate) && calFromDate > calToDate;

  const calendarQuery = useQuery<CalendarResponseData>({
    queryKey: ['sessionsCalendar', calFilterMode, calMonth, calFromDate, calToDate, calUserId],
    enabled: !calHasInvalidRange,
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (calFilterMode === 'month' && calMonth) {
        qs.set('month', calMonth);
      } else if (calFilterMode === 'range') {
        if (calFromDate) qs.set('fromDate', calFromDate);
        if (calToDate) qs.set('toDate', calToDate);
      }
      if (calUserId) qs.set('userId', calUserId);
      const res = await api.get(`/sessions/calendar?${qs.toString()}`);
      return res.data?.data as CalendarResponseData;
    }
  });

  // ------------------------------------------------------------------
  // Session Logs Filters & Query (GET /api/v1/sessions)
  // ------------------------------------------------------------------
  const [logsUserId, setLogsUserId] = useState<string>('');
  const [logsDateType, setLogsDateType] = useState<'all' | 'date' | 'month' | 'range'>('month');
  const [logsExactDate, setLogsExactDate] = useState<string>('');
  const [logsMonth, setLogsMonth] = useState<string>(getCurrentMonthValue);
  const [logsFromDate, setLogsFromDate] = useState<string>('');
  const [logsToDate, setLogsToDate] = useState<string>('');
  const [logsIsActive, setLogsIsActive] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [logsPage, setLogsPage] = useState(1);
  const [logsLimit, setLogsLimit] = useState(50);

  const logsHasInvalidRange =
    logsDateType === 'range' && Boolean(logsFromDate) && Boolean(logsToDate) && logsFromDate > logsToDate;

  const logsQuery = useQuery({
    queryKey: [
      'sessionsLogs',
      logsUserId,
      logsDateType,
      logsExactDate,
      logsMonth,
      logsFromDate,
      logsToDate,
      logsIsActive,
      logsPage,
      logsLimit
    ],
    enabled: activeTab === 'logs' && !logsHasInvalidRange,
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (logsUserId) qs.set('userId', logsUserId);
      if (logsDateType === 'date' && logsExactDate) qs.set('date', logsExactDate);
      if (logsDateType === 'month' && logsMonth) qs.set('month', logsMonth);
      if (logsDateType === 'range') {
        if (logsFromDate) qs.set('fromDate', logsFromDate);
        if (logsToDate) qs.set('toDate', logsToDate);
      }
      if (logsIsActive !== 'ALL') qs.set('isActive', logsIsActive);
      qs.set('page', String(logsPage));
      qs.set('limit', String(logsLimit));

      const res = await api.get(`/sessions?${qs.toString()}`);
      return extractSessionsListPayload(res.data);
    }
  });

  // ------------------------------------------------------------------
  // My History Filters & Query (GET /api/v1/sessions/my-history)
  // ------------------------------------------------------------------
  const [myDateType, setMyDateType] = useState<'all' | 'date' | 'month' | 'range'>('month');
  const [myExactDate, setMyExactDate] = useState<string>('');
  const [myMonth, setMyMonth] = useState<string>(getCurrentMonthValue);
  const [myFromDate, setMyFromDate] = useState<string>('');
  const [myToDate, setMyToDate] = useState<string>('');
  const [myIsActive, setMyIsActive] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [myPage, setMyPage] = useState(1);
  const [myLimit, setMyLimit] = useState(50);

  const myHasInvalidRange =
    myDateType === 'range' && Boolean(myFromDate) && Boolean(myToDate) && myFromDate > myToDate;

  const myHistoryQuery = useQuery({
    queryKey: [
      'mySessionHistory',
      myDateType,
      myExactDate,
      myMonth,
      myFromDate,
      myToDate,
      myIsActive,
      myPage,
      myLimit
    ],
    enabled: activeTab === 'my-history' && !myHasInvalidRange,
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (myDateType === 'date' && myExactDate) qs.set('date', myExactDate);
      if (myDateType === 'month' && myMonth) qs.set('month', myMonth);
      if (myDateType === 'range') {
        if (myFromDate) qs.set('fromDate', myFromDate);
        if (myToDate) qs.set('toDate', myToDate);
      }
      if (myIsActive !== 'ALL') qs.set('isActive', myIsActive);
      qs.set('page', String(myPage));
      qs.set('limit', String(myLimit));

      const res = await api.get(`/sessions/my-history?${qs.toString()}`);
      return extractSessionsListPayload(res.data);
    }
  });

  // ------------------------------------------------------------------
  // Live Online Users (GET /api/v1/sessions/live)
  // ------------------------------------------------------------------
  const liveQuery = useQuery<SessionRecord[]>({
    queryKey: ['sessionsLive'],
    refetchInterval: 30_000,
    queryFn: async () => {
      const res = await api.get('/sessions/live');
      const d = res.data?.data;
      if (Array.isArray(d)) return d;
      if (Array.isArray(d?.items)) return d.items;
      if (Array.isArray(d?.sessions)) return d.sessions;
      return [];
    }
  });

  const liveSessions = liveQuery.data || [];
  const onlineUserIds = useMemo(() => {
    const ids = new Set<string>();
    liveSessions.forEach((s) => {
      if (s.user?.id) ids.add(s.user.id);
      else if (s.userId) ids.add(s.userId);
    });
    return ids;
  }, [liveSessions]);

  // ------------------------------------------------------------------
  // Hierarchy Tree (GET /api/v1/auth/users/hierarchy)
  // ------------------------------------------------------------------
  const hierarchyQuery = useQuery<HierarchyNode[]>({
    queryKey: ['usersHierarchy'],
    enabled: activeTab === 'hierarchy',
    queryFn: async () => {
      const res = await api.get('/auth/users/hierarchy');
      return extractHierarchyRoots(res.data?.data);
    }
  });

  // ------------------------------------------------------------------
  // Force Logout Mutation (POST /api/v1/sessions/:id/force-logout)
  // ------------------------------------------------------------------
  const forceLogoutMutation = useMutation({
    mutationFn: async (targetSessionId: string) => {
      const res = await api.post(`/sessions/${targetSessionId}/force-logout`);
      return res.data;
    },
    onSuccess: (data) => {
      setToast({
        message: data?.message || 'Session has been forcefully logged out.',
        tone: 'success'
      });
      setForceTarget(null);
      queryClient.invalidateQueries({ queryKey: ['sessionsCalendar'] });
      queryClient.invalidateQueries({ queryKey: ['sessionsLogs'] });
      queryClient.invalidateQueries({ queryKey: ['mySessionHistory'] });
      queryClient.invalidateQueries({ queryKey: ['sessionsLive'] });
    },
    onError: (err: any) => {
      setToast({
        message: getApiError(err, 'Failed to force logout session.'),
        tone: 'error'
      });
    }
  });

  // ------------------------------------------------------------------
  // KPI Calculations from Calendar + Live
  // ------------------------------------------------------------------
  const kpis = useMemo(() => {
    const days = calendarQuery.data?.calendar || [];
    const uniqueUsers = new Set<string>();
    let totalMinutes = 0;
    let totalSessions = 0;
    days.forEach((day) => {
      (day.users || []).forEach((u) => {
        if (u.userId) uniqueUsers.add(u.userId);
        totalMinutes += u.totalMinutes || 0;
        totalSessions += u.sessionsCount || 0;
      });
    });
    return {
      activeDays: calendarQuery.data?.totalDaysWithActivity ?? days.length,
      uniqueUsers: uniqueUsers.size,
      totalMinutes,
      totalSessions,
      liveCount: liveSessions.length
    };
  }, [calendarQuery.data, liveSessions.length]);

  const handleJumpToUserSessions = (targetUserId: string) => {
    setLogsUserId(targetUserId);
    setLogsPage(1);
    switchTab('logs');
  };

  return (
    <div className="space-y-5">
      {/* Toast Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Login / Logout & Activity Calendar</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isSuperAdmin
              ? 'Company-wide session tracking, live online monitoring, and team reporting hierarchy.'
              : hasTeamAccess
                ? `Tracking your sessions and ${subUsers.length || user?.subUsersCount || 0} sub-user(s) under your hierarchy.`
                : 'Your personal login/logout timeline and session history.'}
          </p>
        </div>

        {loginAt && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 shrink-0 self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              Signed in since <strong>{formatDateTimeFull(loginAt)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 p-3.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Active Days</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{kpis.activeDays}</p>
            <p className="text-[10px] text-slate-400">in selected calendar period</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <CalendarDays className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-3.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Active Users</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{kpis.uniqueUsers}</p>
            <p className="text-[10px] text-slate-400">{kpis.totalSessions} total session(s)</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-3.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Total Logged Time</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              {formatMinutesDuration(kpis.totalMinutes, '0m')}
            </p>
            <p className="text-[10px] text-slate-400">cumulative duration</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => switchTab('live')}
          className="bg-white border border-slate-200 hover:border-emerald-300 p-3.5 flex items-center justify-between text-left transition-colors"
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Online Right Now</p>
            <p className="text-xl font-bold text-emerald-700 mt-0.5">{kpis.liveCount}</p>
            <p className="text-[10px] text-emerald-600 flex items-center gap-1">
              <Activity className="w-3 h-3" />
              <span>click to view live</span>
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Radio className="w-4 h-4 animate-pulse" />
          </div>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 space-x-5 text-xs font-semibold">
        <button
          type="button"
          onClick={() => switchTab('calendar')}
          className={`flex items-center gap-1.5 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'calendar'
              ? 'border-blue-600 text-blue-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Calendar View</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('logs')}
          className={`flex items-center gap-1.5 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'logs'
              ? 'border-blue-600 text-blue-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ListChecks className="w-4 h-4" />
          <span>Session Logs</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('my-history')}
          className={`flex items-center gap-1.5 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'my-history'
              ? 'border-blue-600 text-blue-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>My History</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('live')}
          className={`flex items-center gap-1.5 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'live'
              ? 'border-emerald-600 text-emerald-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Live Online</span>
          {liveSessions.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded-full">
              {liveSessions.length}
            </span>
          )}
        </button>

        {hasTeamAccess && (
          <button
            type="button"
            onClick={() => switchTab('hierarchy')}
            className={`flex items-center gap-1.5 py-3 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'hierarchy'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <GitBranch className="w-4 h-4" />
            <span>Team Hierarchy</span>
          </button>
        )}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'calendar' && (
        <SessionCalendarView
          data={calendarQuery.data}
          isLoading={calendarQuery.isLoading}
          isError={calendarQuery.isError}
          errorMessage={calendarQuery.error ? getApiError(calendarQuery.error) : undefined}
          filterMode={calFilterMode}
          setFilterMode={setCalFilterMode}
          month={calMonth}
          setMonth={setCalMonth}
          fromDate={calFromDate}
          setFromDate={setCalFromDate}
          toDate={calToDate}
          setToDate={setCalToDate}
          userId={calUserId}
          setUserId={setCalUserId}
          availableUsers={availableUsers}
          showUserFilter={hasTeamAccess}
          canForceLogout={canForceLogout}
          currentSessionId={sessionId}
          currentUserId={user?.id}
          onForceLogout={(s, label) => setForceTarget({ session: s, userLabel: label })}
          onResetFilters={() => {
            setCalFilterMode('month');
            setCalMonth(getCurrentMonthValue());
            setCalFromDate('');
            setCalToDate('');
            setCalUserId('');
          }}
        />
      )}

      {activeTab === 'logs' && (
        <SessionLogsView
          title="Session Logs"
          subtitle="Filterable login/logout records scoped automatically to your reporting hierarchy."
          sessions={logsQuery.data?.items || []}
          pagination={logsQuery.data?.pagination || { page: 1, limit: logsLimit, total: 0, totalPages: 1 }}
          isLoading={logsQuery.isLoading}
          isFetching={logsQuery.isFetching}
          isError={logsQuery.isError}
          errorMessage={logsQuery.error ? getApiError(logsQuery.error) : undefined}
          showUserFilter={hasTeamAccess}
          availableUsers={availableUsers}
          userId={logsUserId}
          setUserId={setLogsUserId}
          dateFilterType={logsDateType}
          setDateFilterType={setLogsDateType}
          exactDate={logsExactDate}
          setExactDate={setLogsExactDate}
          month={logsMonth}
          setMonth={setLogsMonth}
          fromDate={logsFromDate}
          setFromDate={setLogsFromDate}
          toDate={logsToDate}
          setToDate={setLogsToDate}
          isActiveFilter={logsIsActive}
          setIsActiveFilter={setLogsIsActive}
          page={logsPage}
          setPage={setLogsPage}
          limit={logsLimit}
          setLimit={setLogsLimit}
          onReset={() => {
            setLogsUserId('');
            setLogsDateType('month');
            setLogsExactDate('');
            setLogsMonth(getCurrentMonthValue());
            setLogsFromDate('');
            setLogsToDate('');
            setLogsIsActive('ALL');
            setLogsPage(1);
          }}
          onRefresh={() => logsQuery.refetch()}
          canForceLogout={canForceLogout}
          currentSessionId={sessionId}
          currentUserId={user?.id}
          onForceLogout={(s, label) => setForceTarget({ session: s, userLabel: label })}
        />
      )}

      {activeTab === 'my-history' && (
        <SessionLogsView
          title="My Login / Logout History"
          subtitle="Personal history of all your sign-ins, sign-outs, and active session durations."
          sessions={myHistoryQuery.data?.items || []}
          pagination={myHistoryQuery.data?.pagination || { page: 1, limit: myLimit, total: 0, totalPages: 1 }}
          isLoading={myHistoryQuery.isLoading}
          isFetching={myHistoryQuery.isFetching}
          isError={myHistoryQuery.isError}
          errorMessage={myHistoryQuery.error ? getApiError(myHistoryQuery.error) : undefined}
          showUserFilter={false}
          dateFilterType={myDateType}
          setDateFilterType={setMyDateType}
          exactDate={myExactDate}
          setExactDate={setMyExactDate}
          month={myMonth}
          setMonth={setMyMonth}
          fromDate={myFromDate}
          setFromDate={setMyFromDate}
          toDate={myToDate}
          setToDate={setMyToDate}
          isActiveFilter={myIsActive}
          setIsActiveFilter={setMyIsActive}
          page={myPage}
          setPage={setMyPage}
          limit={myLimit}
          setLimit={setMyLimit}
          onReset={() => {
            setMyDateType('month');
            setMyExactDate('');
            setMyMonth(getCurrentMonthValue());
            setMyFromDate('');
            setMyToDate('');
            setMyIsActive('ALL');
            setMyPage(1);
          }}
          onRefresh={() => myHistoryQuery.refetch()}
          canForceLogout={false}
          currentSessionId={sessionId}
          currentUserId={user?.id}
        />
      )}

      {activeTab === 'live' && (
        <LiveSessionsView
          sessions={liveSessions}
          isLoading={liveQuery.isLoading}
          isFetching={liveQuery.isFetching}
          isError={liveQuery.isError}
          errorMessage={liveQuery.error ? getApiError(liveQuery.error) : undefined}
          onRefresh={() => liveQuery.refetch()}
          canForceLogout={canForceLogout}
          currentSessionId={sessionId}
          onForceLogout={(s, label) => setForceTarget({ session: s, userLabel: label })}
        />
      )}

      {activeTab === 'hierarchy' && hasTeamAccess && (
        <HierarchyTreeView
          nodes={hierarchyQuery.data || []}
          isLoading={hierarchyQuery.isLoading}
          isError={hierarchyQuery.isError}
          errorMessage={hierarchyQuery.error ? getApiError(hierarchyQuery.error) : undefined}
          onlineUserIds={onlineUserIds}
          currentUserId={user?.id}
          onViewSessions={handleJumpToUserSessions}
        />
      )}

      {/* Force Logout Confirmation Modal */}
      {forceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-sm w-full p-6 shadow-2xl border border-slate-200 rounded-xl">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2 text-rose-700">
                <LogOut className="w-5 h-5" />
                <h3 className="font-bold text-sm">Force Logout Session?</h3>
              </div>
              <button
                type="button"
                disabled={forceLogoutMutation.isPending}
                onClick={() => setForceTarget(null)}
              >
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This will immediately close the active session for{' '}
              <strong className="text-slate-900">{forceTarget.userLabel}</strong> (logged in at{' '}
              <span className="font-medium">{formatDateTimeFull(forceTarget.session.loginAt)}</span>) and mark it as{' '}
              <span className="font-mono font-semibold text-rose-700">FORCED</span>.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={forceLogoutMutation.isPending}
                onClick={() => setForceTarget(null)}
                className="px-3.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={forceLogoutMutation.isPending}
                onClick={() => forceLogoutMutation.mutate(forceTarget.session.id)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold disabled:opacity-50"
              >
                {forceLogoutMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Force Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
