import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  Plus,
  Search,
  RefreshCw,
  RotateCcw,
  LayoutList,
  Kanban,
  Users,
  UserCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  PauseCircle,
  CircleDot,
  Eye,
  Edit3,
  Trash2,
  MessageSquare,
  Paperclip,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  X
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskItem,
  TaskPagination,
  TaskPriority,
  TaskScope,
  TaskStatus,
  TaskSummary,
  TaskClientRef,
  TaskUserRef,
  formatShortDate,
  formatUserName,
  getApiErrorMessage,
  getRelativeDueLabel,
  isTaskAssignedToClient,
  isTaskOverdue,
  resolveTaskDisplayAssignee
} from '../modules/tasks/types';
import { TaskPriorityBadge, TaskStatusBadge, TaskUserChip } from '../modules/tasks/TaskBadges';
import { CreateEditTaskModal } from '../modules/tasks/CreateEditTaskModal';
import { TaskStatusModal } from '../modules/tasks/TaskStatusModal';
import { DeleteTaskModal } from '../modules/tasks/DeleteTaskModal';
import { TaskDetail } from '../modules/tasks/TaskDetail';
import { TaskKanbanBoard } from '../modules/tasks/TaskKanbanBoard';

export const TasksPage: React.FC = () => {
  const { user, hasPermission, isClient } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const isSuperAdmin = Boolean(user?.roles?.includes('SUPER_ADMIN'));
  const projectFilterFromUrl = searchParams.get('projectId') || 'ALL';

  // URL-synced scope & detail task id
  const [scope, setScope] = useState<TaskScope>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // View mode: table vs kanban (synced with ?view=board)
  const [viewMode, setViewModeState] = useState<'table' | 'board'>(() =>
    searchParams.get('view') === 'board' ? 'board' : 'table'
  );

  const setViewMode = (next: 'table' | 'board') => {
    setViewModeState(next);
    const updated = new URLSearchParams(searchParams);
    if (next === 'board') updated.set('view', 'board');
    else updated.delete('view');
    setSearchParams(updated, { replace: true });
  };

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'INTERNAL' | 'CLIENT'>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>(projectFilterFromUrl);
  const [overdueOnly, setOverdueOnlyState] = useState(() => searchParams.get('overdue') === 'true');

  useEffect(() => {
    const nextProject = searchParams.get('projectId') || 'ALL';
    if (nextProject !== projectFilter) {
      setProjectFilter(nextProject);
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const setOverdueOnly = (next: boolean) => {
    setOverdueOnlyState(next);
    const updated = new URLSearchParams(searchParams);
    if (next) updated.set('overdue', 'true');
    else updated.delete('overdue');
    setSearchParams(updated, { replace: true });
  };
  const [userFilter, setUserFilter] = useState<string>('ALL');
  const [dateMode, setDateMode] = useState<'exact' | 'range'>('exact');
  const [exactDate, setExactDate] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [boardPage, setBoardPage] = useState(1);
  const [boardLoadedTasks, setBoardLoadedTasks] = useState<TaskItem[]>([]);
  const observedUsersRef = useRef<Map<string, TaskUserRef>>(new Map());

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [statusModalTask, setStatusModalTask] = useState<TaskItem | null>(null);
  const [statusModalInitial, setStatusModalInitial] = useState<TaskStatus | undefined>(undefined);
  const [deleteModalTask, setDeleteModalTask] = useState<TaskItem | null>(null);

  // Toast banner
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const notify = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Debounce search input to avoid firing API calls on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Sync scope & detail ID with route path
  useEffect(() => {
    const path = location.pathname;
    if (params.id && params.id !== 'my-tasks' && params.id !== 'team-tasks') {
      setSelectedTaskId(params.id);
      const navState = location.state as { fromScope?: TaskScope } | null;
      if (navState?.fromScope) {
        setScope(navState.fromScope);
      }
    } else if (path.endsWith('/my-tasks')) {
      setSelectedTaskId(null);
      setScope('my');
    } else if (path.endsWith('/team-tasks')) {
      setSelectedTaskId(null);
      setScope('team');
    } else {
      setSelectedTaskId(null);
      setScope('all');
    }
  }, [location.pathname, location.state, params.id]);

  // Summary KPI Query
  const {
    data: summary,
    isFetching: summaryFetching,
    isError: summaryError,
    isSuccess: summaryLoaded,
    refetch: refetchSummary
  } = useQuery<TaskSummary>({
    queryKey: ['taskSummary'],
    queryFn: async () => {
      const res = await api.get('/tasks/summary');
      return res.data?.data as TaskSummary;
    }
  });

  // Board view fetches 200 per page and supports Load More for >200 tasks.
  // List view (including ?overdue=true) uses full server-side pagination.
  const effectiveLimit = viewMode === 'board' ? 200 : limit;
  const effectivePage = viewMode === 'board' ? boardPage : page;
  const hasInvalidDateRange = dateMode === 'range' && Boolean(fromDate) && Boolean(toDate) && fromDate > toDate;

  // Reset Board accumulated tasks whenever filters/scope/viewMode change
  const boardResetKey = `${scope}|${debouncedSearch}|${statusFilter}|${priorityFilter}|${sourceFilter}|${projectFilter}|${overdueOnly}|${userFilter}|${dateMode}|${exactDate}|${fromDate}|${toDate}|${viewMode}`;
  const prevBoardResetKeyRef = useRef(boardResetKey);
  useEffect(() => {
    if (prevBoardResetKeyRef.current !== boardResetKey) {
      prevBoardResetKeyRef.current = boardResetKey;
      setBoardPage(1);
      setBoardLoadedTasks([]);
    }
  }, [boardResetKey]);

  const { data: clientProjectsList = [] } = useQuery<
    Array<{ id: string; code: string; name: string; clientId?: string }>
  >({
    queryKey: ['taskClientProjects', isClient],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const res = await api.get(isClient ? '/client/projects?limit=100' : '/projects?limit=100');
        return res.data?.data?.items || [];
      } catch {
        return [];
      }
    }
  });

  const { data: taskClientsList = [] } = useQuery<TaskClientRef[]>({
    queryKey: ['taskClients'],
    enabled: Boolean(user?.id) && !isClient,
    queryFn: async () => {
      try {
        const res = await api.get('/tasks/clients');
        return Array.isArray(res.data?.data) ? (res.data.data as TaskClientRef[]) : [];
      } catch {
        return [];
      }
    }
  });

  // Task List Query using exact endpoints per scope (with server-side ?overdue=true)
  const {
    data: listData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch
  } = useQuery<{ items: TaskItem[]; pagination: TaskPagination }>({
    enabled: !selectedTaskId && !hasInvalidDateRange,
    queryKey: [
      'tasks',
      scope,
      debouncedSearch,
      statusFilter,
      priorityFilter,
      sourceFilter,
      projectFilter,
      overdueOnly,
      userFilter,
      dateMode,
      exactDate,
      fromDate,
      toDate,
      effectivePage,
      effectiveLimit
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (scope === 'all') qs.set('scope', 'all');
      if (userFilter !== 'ALL') qs.set('userId', userFilter);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (priorityFilter !== 'ALL') qs.set('priority', priorityFilter);
      if (!isClient && sourceFilter !== 'ALL') qs.set('source', sourceFilter);
      if (projectFilter !== 'ALL') qs.set('projectId', projectFilter);
      if (overdueOnly) qs.set('overdue', 'true');
      if (dateMode === 'exact' && exactDate) qs.set('date', exactDate);
      if (dateMode === 'range') {
        if (fromDate) qs.set('fromDate', fromDate);
        if (toDate) qs.set('toDate', toDate);
      }
      if (debouncedSearch.trim()) qs.set('search', debouncedSearch.trim());
      qs.set('page', String(effectivePage));
      qs.set('limit', String(effectiveLimit));

      const endpoint =
        scope === 'my'
          ? '/tasks/my-tasks'
          : scope === 'team'
            ? '/tasks/team-tasks'
            : '/tasks';

      const res = await api.get(`${endpoint}?${qs.toString()}`);
      const payload = res.data?.data || {};
      return {
        items: Array.isArray(payload.items) ? payload.items : [],
        pagination: payload.pagination || {
          page: effectivePage,
          limit: effectiveLimit,
          total: 0,
          totalPages: 1
        }
      };
    }
  });

  const rawTasks = listData?.items || [];
  const pagination = listData?.pagination || { page: 1, limit: effectiveLimit, total: 0, totalPages: 1 };

  // Accumulate unique tasks on Board view as user clicks "Load More Tasks"
  useEffect(() => {
    if (viewMode !== 'board' || !listData) return;
    if (boardPage === 1) {
      setBoardLoadedTasks(listData.items);
    } else {
      setBoardLoadedTasks((prev) => {
        const map = new Map<string, TaskItem>();
        prev.forEach((t) => map.set(t.id, t));
        listData.items.forEach((t) => map.set(t.id, t));
        return Array.from(map.values());
      });
    }
  }, [viewMode, listData, boardPage]);

  const tasks = viewMode === 'board' ? (boardLoadedTasks.length > 0 || boardPage > 1 ? boardLoadedTasks : rawTasks) : rawTasks;

  // Primary source: GET /tasks/assignees (returns strictly active allowed users:
  // SUPER_ADMIN -> all active, Manager -> self + sub-user tree, Employee -> self only)
  const {
    data: taskAssigneesData,
    isError: taskAssigneesFailed
  } = useQuery<TaskUserRef[]>({
    queryKey: ['taskAssignees'],
    retry: false,
    queryFn: async () => {
      const res = await api.get('/tasks/assignees');
      const list = Array.isArray(res.data?.data) ? (res.data.data as TaskUserRef[]) : [];
      return list.filter((u) => u && u.isActive !== false);
    }
  });

  // Fallback ONLY if GET /tasks/assignees is unavailable on an older backend
  const { data: subUsers = [] } = useQuery<TaskUserRef[]>({
    queryKey: ['taskSubUsers'],
    enabled: taskAssigneesFailed,
    retry: false,
    queryFn: async () => {
      try {
        const res = await api.get('/auth/users/sub-users');
        const list = Array.isArray(res.data?.data) ? (res.data.data as TaskUserRef[]) : [];
        return list.filter((u) => u && u.isActive !== false);
      } catch {
        return [];
      }
    }
  });

  const canQuerySystemUsers = hasPermission('SETTINGS', 'VIEW') || isSuperAdmin;
  const { data: systemUsers = [] } = useQuery<TaskUserRef[]>({
    queryKey: ['taskSystemUsers'],
    enabled: taskAssigneesFailed && canQuerySystemUsers,
    retry: false,
    queryFn: async () => {
      try {
        const res = await api.get('/auth/users');
        const users = Array.isArray(res.data?.data) ? (res.data.data as TaskUserRef[]) : [];
        return users.filter((u) => u && u.isActive !== false);
      } catch {
        return [];
      }
    }
  });

  // Strictly use GET /tasks/assignees when available so employees with CRM:VIEW
  // never see unauthorized peers in the assignee/filter dropdown.
  const assignableUsers = useMemo<TaskUserRef[]>(() => {
    const map = new Map<string, TaskUserRef>();
    const add = (u?: TaskUserRef | null, persist = false) => {
      if (!u?.id || u.isActive === false) return;
      const normalized: TaskUserRef = {
        id: u.id,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        email: u.email || '',
        isActive: u.isActive
      };
      if (persist && !observedUsersRef.current.has(u.id)) {
        observedUsersRef.current.set(u.id, normalized);
      }
      if (!map.has(u.id)) {
        map.set(u.id, normalized);
      }
    };

    if (taskAssigneesData && taskAssigneesData.length > 0) {
      taskAssigneesData.forEach((u) => add(u));
      if (user && !map.has(user.id)) {
        add({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email
        });
      }
    } else {
      if (user) {
        add({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email
        });
      }
      subUsers.forEach((u) => add(u));
      systemUsers.forEach((u) => add(u));
    }

    return Array.from(map.values()).sort((a, b) =>
      formatUserName(a).localeCompare(formatUserName(b))
    );
  }, [user, taskAssigneesData, subUsers, systemUsers]);

  // Quick drag-and-drop status mutation on Kanban board
  const quickStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) => {
      await api.patch(`/tasks/${id}/status`, { status });
    },
    onSuccess: (_data, vars) => {
      setBoardLoadedTasks((prev) =>
        prev.map((t) => (t.id === vars.id ? { ...t, status: vars.status } : t))
      );
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
      queryClient.invalidateQueries({ queryKey: ['taskDetail', vars.id] });
      const label = TASK_STATUS_META[vars.status].label;
      if (statusFilter !== 'ALL' && statusFilter !== vars.status) {
        notify(
          `Task moved to ${label} (hidden by active "${TASK_STATUS_META[statusFilter].label}" filter)`,
          'success'
        );
      } else {
        notify(`Task moved to ${label}`, 'success');
      }
    },
    onError: (err: any) => {
      notify(getApiErrorMessage(err, 'Failed to move task'), 'error');
    }
  });

  const updatingTaskId = quickStatusMutation.isPending ? quickStatusMutation.variables?.id ?? null : null;

  const getScopeUrl = (targetScope: TaskScope, keepSearch = true) => {
    const base =
      targetScope === 'my'
        ? '/tasks/my-tasks'
        : targetScope === 'team'
          ? '/tasks/team-tasks'
          : '/tasks';
    if (!keepSearch) return base;
    const qs = searchParams.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const handleScopeChange = (nextScope: TaskScope) => {
    setScope(nextScope);
    setSelectedTaskId(null);
    setUserFilter('ALL');
    setPage(1);
    navigate(getScopeUrl(nextScope));
  };

  const handleOpenDetail = (task: TaskItem) => {
    setSelectedTaskId(task.id);
    navigate(`/tasks/${task.id}`, {
      state: { fromScope: scope, fromView: viewMode }
    });
  };

  const handleBackFromDetail = () => {
    setSelectedTaskId(null);
    const navState = location.state as { fromScope?: TaskScope; fromView?: 'table' | 'board' } | null;
    const targetScope = navState?.fromScope || scope;
    const targetView = navState?.fromView || viewMode;
    const base =
      targetScope === 'my'
        ? '/tasks/my-tasks'
        : targetScope === 'team'
          ? '/tasks/team-tasks'
          : '/tasks';
    navigate(targetView === 'board' ? `${base}?view=board` : base);
  };

  const handleClearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setSourceFilter('ALL');
    setProjectFilter('ALL');
    setOverdueOnly(false);
    setUserFilter('ALL');
    setDateMode('exact');
    setExactDate('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    sourceFilter !== 'ALL' ||
    projectFilter !== 'ALL' ||
    overdueOnly ||
    userFilter !== 'ALL' ||
    Boolean(exactDate) ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const safeSummary: TaskSummary = summary || {
    totalVisible: 0,
    myTasks: 0,
    subUserTasks: 0,
    subUsersCount: 0,
    overdue: 0,
    byStatus: {
      TODO: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0
    }
  };

  const completionPct =
    safeSummary.totalVisible > 0
      ? Math.round((safeSummary.byStatus.COMPLETED / safeSummary.totalVisible) * 100)
      : 0;

  const canSeeTeamTab =
    !isClient && (isSuperAdmin || safeSummary.subUsersCount > 0 || safeSummary.subUserTasks > 0);

  // Redirect employees who directly navigate to /tasks/team-tasks without team access
  useEffect(() => {
    if (!selectedTaskId && summaryLoaded && scope === 'team' && !canSeeTeamTab) {
      setScope('my');
      navigate(getScopeUrl('my'), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTaskId, summaryLoaded, scope, canSeeTeamTab]);

  const openCreateModal = () => {
    setEditingTask(null);
    setFormModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setFormModalOpen(true);
  };

  const openStatusModal = (task: TaskItem, initialStatus?: TaskStatus) => {
    setStatusModalTask(task);
    setStatusModalInitial(initialStatus);
  };

  const startIdx = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIdx = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-5">
      {/* Toast Notification Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 border shadow-lg flex items-center gap-3 text-xs font-semibold max-w-sm ${
            toast.tone === 'success'
              ? 'bg-emerald-900 border-emerald-700 text-white'
              : 'bg-rose-700 border-rose-800 text-white'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!selectedTaskId && (
        <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Refresh */}
            <button
              type="button"
              onClick={() => {
                refetch();
                queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
              }}
              className="p-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors"
              title="Refresh tasks"
            >
              <RefreshCw
                className={`w-4 h-4 ${isFetching || summaryFetching ? 'animate-spin text-blue-600' : ''}`}
              />
            </button>

            {/* View Toggle */}
            <div className="inline-flex border border-slate-300 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'board'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Board
              </button>
            </div>

            {/* New Task Button */}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </div>
        )}

      {/* Render Task Detail View if task selected */}
      {selectedTaskId ? (
        <TaskDetail
          taskId={selectedTaskId}
          onBack={handleBackFromDetail}
          assignableUsers={assignableUsers}
          clients={taskClientsList}
          clientProjects={clientProjectsList}
          currentUserId={user?.id}
          isClientPortal={isClient}
          onNotify={notify}
        />
      ) : (
        <>
          {/* 1. Interactive Summary KPI Cards */}
          <div
            className={`grid grid-cols-2 md:grid-cols-4 gap-2.5 ${
              canSeeTeamTab ? 'xl:grid-cols-8' : isClient ? 'xl:grid-cols-6' : 'xl:grid-cols-7'
            }`}
          >
            {/* Total Visible */}
            <button
              type="button"
              onClick={() => {
                setScope('all');
                handleClearFilters();
                navigate(viewMode === 'board' ? '/tasks?view=board' : '/tasks');
              }}
              className={`text-left p-3.5 border transition-all ${
                scope === 'all' && !hasActiveFilters
                  ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-slate-500 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Total</span>
                <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 leading-none">
                {safeSummary.totalVisible}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">
                {completionPct}% completed
              </span>
            </button>

            {/* My Tasks (Staff only - identical to Total for Client) */}
            {!isClient && (
              <button
                type="button"
                onClick={() => handleScopeChange('my')}
                className={`text-left p-3.5 border transition-all ${
                  scope === 'my'
                    ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/30'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-indigo-600 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider">My Tasks</span>
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
                <p className="text-2xl font-bold text-indigo-700 leading-none">
                  {safeSummary.myTasks}
                </p>
                <span className="text-[10px] text-slate-500 mt-1 block">Owned by you</span>
              </button>
            )}

            {/* Sub-user / Team Tasks */}
            {canSeeTeamTab && (
              <button
                type="button"
                onClick={() => handleScopeChange('team')}
                className={`text-left p-3.5 border transition-all ${
                  scope === 'team'
                    ? 'bg-teal-50/70 border-teal-500 ring-1 ring-teal-500/30'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-teal-600 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Team</span>
                  <Users className="w-3.5 h-3.5" />
                </div>
                <p className="text-2xl font-bold text-teal-700 leading-none">
                  {safeSummary.subUserTasks}
                </p>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  {isSuperAdmin && safeSummary.subUsersCount === 0
                    ? 'Company-wide'
                    : `${safeSummary.subUsersCount} sub-user${safeSummary.subUsersCount === 1 ? '' : 's'}`}
                </span>
              </button>
            )}

            {/* Overdue */}
            <button
              type="button"
              onClick={() => {
                const next = !overdueOnly;
                setOverdueOnly(next);
                if (next && (statusFilter === 'COMPLETED' || statusFilter === 'CANCELLED')) {
                  setStatusFilter('ALL');
                }
                setPage(1);
              }}
              className={`text-left p-3.5 border border-l-4 border-l-rose-500 transition-all ${
                overdueOnly
                  ? 'bg-rose-50/70 border-rose-500 ring-1 ring-rose-500/30'
                  : 'bg-white border-slate-200 hover:border-rose-300'
              }`}
              title="Filter overdue tasks"
            >
              <div className="flex items-center justify-between text-rose-600 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Overdue</span>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <p className="text-2xl font-bold text-rose-700 leading-none">
                {safeSummary.overdue}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">Past due date</span>
            </button>

            {/* To Do */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter(statusFilter === 'TODO' ? 'ALL' : 'TODO');
                setPage(1);
              }}
              className={`text-left p-3.5 border transition-all ${
                statusFilter === 'TODO'
                  ? 'bg-slate-100 border-slate-500 ring-1 ring-slate-400/40'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-slate-500 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">To Do</span>
                <CircleDot className="w-3.5 h-3.5" />
              </div>
              <p className="text-2xl font-bold text-slate-800 leading-none">
                {safeSummary.byStatus.TODO}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">Queued</span>
            </button>

            {/* In Progress */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter(statusFilter === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS');
                setPage(1);
              }}
              className={`text-left p-3.5 border transition-all ${
                statusFilter === 'IN_PROGRESS'
                  ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-blue-600 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Active</span>
                <Clock className="w-3.5 h-3.5" />
              </div>
              <p className="text-2xl font-bold text-blue-700 leading-none">
                {safeSummary.byStatus.IN_PROGRESS}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">In progress</span>
            </button>

            {/* On Hold */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter(statusFilter === 'ON_HOLD' ? 'ALL' : 'ON_HOLD');
                setPage(1);
              }}
              className={`text-left p-3.5 border transition-all ${
                statusFilter === 'ON_HOLD'
                  ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-amber-600 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">On Hold</span>
                <PauseCircle className="w-3.5 h-3.5" />
              </div>
              <p className="text-2xl font-bold text-amber-700 leading-none">
                {safeSummary.byStatus.ON_HOLD}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">Waiting</span>
            </button>

            {/* Completed */}
            <button
              type="button"
              onClick={() => {
                const next = statusFilter === 'COMPLETED' ? 'ALL' : 'COMPLETED';
                setStatusFilter(next);
                if (next === 'COMPLETED') setOverdueOnly(false);
                setPage(1);
              }}
              className={`text-left p-3.5 border transition-all ${
                statusFilter === 'COMPLETED'
                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-600 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Done</span>
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <p className="text-2xl font-bold text-emerald-700 leading-none">
                {safeSummary.byStatus.COMPLETED}
              </p>
              <span className="text-[10px] text-slate-500 mt-1 block">Completed</span>
            </button>
          </div>

          {/* Summary Error Banner */}
          {summaryError && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Unable to load task summary counts. KPI totals and Team tab may be incomplete.</span>
              </div>
              <button
                type="button"
                onClick={() => refetchSummary()}
                className="px-3 py-1 bg-white border border-amber-300 text-amber-800 font-semibold hover:bg-amber-100 shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* 2. Completion Progress Bar */}
          {safeSummary.totalVisible > 0 && (
            <div className="bg-white border border-slate-200 px-4 py-2.5 flex items-center gap-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
                Overall Progress
              </span>
              <div className="flex-1 h-2 bg-slate-100 overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${(safeSummary.byStatus.COMPLETED / safeSummary.totalVisible) * 100}%` }}
                  title={`Completed: ${safeSummary.byStatus.COMPLETED}`}
                />
                <div
                  className="bg-blue-500 h-full transition-all"
                  style={{ width: `${(safeSummary.byStatus.IN_PROGRESS / safeSummary.totalVisible) * 100}%` }}
                  title={`In Progress: ${safeSummary.byStatus.IN_PROGRESS}`}
                />
                <div
                  className="bg-amber-400 h-full transition-all"
                  style={{ width: `${(safeSummary.byStatus.ON_HOLD / safeSummary.totalVisible) * 100}%` }}
                  title={`On Hold: ${safeSummary.byStatus.ON_HOLD}`}
                />
                <div
                  className="bg-slate-400 h-full transition-all"
                  style={{ width: `${(safeSummary.byStatus.TODO / safeSummary.totalVisible) * 100}%` }}
                  title={`To Do: ${safeSummary.byStatus.TODO}`}
                />
                <div
                  className="bg-rose-400 h-full transition-all"
                  style={{ width: `${(safeSummary.byStatus.CANCELLED / safeSummary.totalVisible) * 100}%` }}
                  title={`Cancelled: ${safeSummary.byStatus.CANCELLED}`}
                />
              </div>
              <span className="text-xs font-bold font-mono text-slate-800 shrink-0">
                {completionPct}%
              </span>
            </div>
          )}

          {/* 3. Scope Tabs + Filter Bar */}
          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              {/* Scope Switcher */}
              {isClient ? (
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                  <span>My Submitted &amp; Project Tasks ({safeSummary.totalVisible})</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 w-fit">
                  <button
                    type="button"
                    onClick={() => handleScopeChange('all')}
                    className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      scope === 'all'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    All Tasks
                    <span
                      className={`ml-1.5 px-1.5 py-0.5 text-[10px] font-mono ${
                        scope === 'all' ? 'bg-blue-500 text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      {safeSummary.totalVisible}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScopeChange('my')}
                    className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      scope === 'my'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    My Tasks
                    <span
                      className={`ml-1.5 px-1.5 py-0.5 text-[10px] font-mono ${
                        scope === 'my' ? 'bg-blue-500 text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      {safeSummary.myTasks}
                    </span>
                  </button>
                  {canSeeTeamTab && (
                    <button
                      type="button"
                      onClick={() => handleScopeChange('team')}
                      className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        scope === 'team'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                      }`}
                    >
                      Team Tasks
                      <span
                        className={`ml-1.5 px-1.5 py-0.5 text-[10px] font-mono ${
                          scope === 'team' ? 'bg-blue-500 text-white' : 'bg-white text-slate-600'
                        }`}
                      >
                        {safeSummary.subUserTasks}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Search */}
              <div className="relative w-full lg:w-80">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search task #, title, description..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            {/* Secondary Filter Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              {/* Status */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value as 'ALL' | TaskStatus;
                  setStatusFilter(next);
                  if (next === 'COMPLETED' || next === 'CANCELLED') {
                    setOverdueOnly(false);
                  }
                  setPage(1);
                }}
                className="px-2.5 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All Statuses</option>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </select>

              {/* Priority */}
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value as 'ALL' | TaskPriority);
                  setPage(1);
                }}
                className="px-2.5 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All Priorities</option>
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_META[p].label}
                  </option>
                ))}
              </select>

              {/* User Filter (Staff Only) */}
              {!isClient && (
                <select
                  value={userFilter}
                  onChange={(e) => {
                    setUserFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                >
                  <option value="ALL">All Visible Users</option>
                  {assignableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {formatUserName(u)}
                      {u.id === user?.id ? ' (You)' : ''}
                    </option>
                  ))}
                </select>
              )}

              {/* Date Filter Mode + Inputs */}
              <div className="sm:col-span-2 lg:col-span-2 flex items-center gap-1.5">
                <select
                  value={dateMode}
                  onChange={(e) => {
                    setDateMode(e.target.value as 'exact' | 'range');
                    setExactDate('');
                    setFromDate('');
                    setToDate('');
                    setPage(1);
                  }}
                  className="px-2 py-2 border border-slate-200 bg-slate-50 text-[11px] font-semibold focus:outline-none focus:border-blue-600 shrink-0"
                >
                  <option value="exact">Exact Day</option>
                  <option value="range">Date Range</option>
                </select>
                {dateMode === 'exact' ? (
                  <input
                    type="date"
                    value={exactDate}
                    onChange={(e) => {
                      setExactDate(e.target.value);
                      setPage(1);
                    }}
                    className="flex-1 min-w-0 px-2.5 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                    title="Filter by exact taskDate"
                  />
                ) : (
                  <div className="flex-1 flex items-center gap-1 min-w-0">
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => {
                        setFromDate(e.target.value);
                        setPage(1);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                      title="From date"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => {
                        setToDate(e.target.value);
                        setPage(1);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                      title="To date"
                    />
                  </div>
                )}
              </div>

              {/* Clear Filters */}
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>

            {(isSuperAdmin || isClient) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                {isSuperAdmin && (
                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value as 'ALL' | 'INTERNAL' | 'CLIENT');
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Task Sources</option>
                    <option value="CLIENT">Client Requests Only</option>
                    <option value="INTERNAL">Internal Team Tasks Only</option>
                  </select>
                )}

                {clientProjectsList.length > 0 && (
                  <select
                    value={projectFilter}
                    onChange={(e) => {
                      setProjectFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Projects</option>
                    {clientProjectsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Invalid Date Range Banner */}
          {hasInvalidDateRange && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>"From" date cannot be later than "To" date. Adjust the date range to view matching tasks.</span>
            </div>
          )}

          {/* Error Banner */}
          {isError && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{getApiErrorMessage(error, 'Failed to load tasks.')}</span>
              </div>
              <button
                onClick={() => refetch()}
                className="px-3 py-1 bg-white border border-rose-300 text-rose-700 font-semibold hover:bg-rose-100"
              >
                Retry
              </button>
            </div>
          )}

          {/* 4. Main Data Area (Table or Kanban Board) */}
          {isLoading ? (
            <div className="bg-white border border-slate-200 p-16 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-3" />
              <p className="text-xs font-semibold text-slate-500">Loading tasks...</p>
            </div>
          ) : viewMode === 'board' ? (
            <div className="space-y-2.5">
              {pagination.total > tasks.length && (
                <div className="px-3.5 py-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Showing <strong>{tasks.length}</strong> of <strong>{pagination.total}</strong> tasks on Board view.
                    </span>
                  </div>
                  {pagination.page < pagination.totalPages && (
                    <button
                      type="button"
                      disabled={isFetching}
                      onClick={() => setBoardPage((p) => p + 1)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold disabled:opacity-50"
                    >
                      {isFetching && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Load More Tasks</span>
                    </button>
                  )}
                </div>
              )}
              <TaskKanbanBoard
                tasks={tasks}
                onSelectTask={handleOpenDetail}
                onEditTask={openEditModal}
                onStatusTask={openStatusModal}
                onDeleteTask={setDeleteModalTask}
                onDropStatusChange={(task, nextStatus) =>
                  quickStatusMutation.mutate({ id: task.id, status: nextStatus })
                }
                onQuickCreate={openCreateModal}
                updatingTaskId={updatingTaskId}
                columnTotals={scope === 'all' && !hasActiveFilters ? safeSummary.byStatus : undefined}
                isTruncated={pagination.total > tasks.length}
              />
            </div>
          ) : (
            <div className="bg-white border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3 w-[118px]">Task #</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Task Title & Details</th>
                      <th className="py-2.5 px-2.5 w-[88px]">Priority</th>
                      <th className="py-2.5 px-2.5 w-[112px]">Status</th>
                      <th className="py-2.5 px-2.5 w-[150px]">Assigned To</th>
                      <th className="py-2.5 px-2.5 w-[118px] hidden xl:table-cell">Created By</th>
                      <th className="py-2.5 px-2.5 w-[108px]">Due Date</th>
                      <th className="py-2.5 px-3 w-[116px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {tasks.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-2">
                            <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                              <CheckSquare className="w-5 h-5" />
                            </div>
                            <p className="text-sm font-bold text-slate-800">No tasks found</p>
                            <p className="text-xs text-slate-500">
                              {hasActiveFilters
                                ? 'Try adjusting or clearing your active filters.'
                                : scope === 'team'
                                  ? 'No tasks assigned to sub-users yet.'
                                  : 'Create your first task to start tracking work.'}
                            </p>
                            <div className="pt-2 flex items-center gap-2">
                              {hasActiveFilters && (
                                <button
                                  type="button"
                                  onClick={handleClearFilters}
                                  className="px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                                >
                                  Clear Filters
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                New Task
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      tasks.map((task) => {
                        const overdue = isTaskOverdue(task);
                        const dueLabel = getRelativeDueLabel(task);
                        const commentCount = task._count?.comments ?? task.comments?.length ?? 0;
                        const attachmentCount =
                          task._count?.attachments ?? task.attachments?.length ?? 0;

                        return (
                          <tr
                            key={task.id}
                            className={`hover:bg-blue-50/30 transition-colors ${
                              overdue ? 'bg-rose-50/20' : ''
                            }`}
                          >
                            {/* Task # */}
                            <td className="py-2.5 px-3 align-top">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(task)}
                                className="font-mono text-[11px] font-bold text-blue-700 hover:underline whitespace-nowrap block"
                              >
                                {task.taskNumber}
                              </button>
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">
                                <Calendar className="w-2.5 h-2.5" />
                                {formatShortDate(task.taskDate)}
                              </span>
                            </td>

                            {/* Title & Description */}
                            <td className="py-2.5 px-3 align-top">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(task)}
                                className="text-left font-bold text-slate-900 hover:text-blue-700 block leading-snug"
                              >
                                {task.title}
                              </button>
                              {(task.source === 'CLIENT' || task.project || task.isClientVisible) && (
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  {task.source === 'CLIENT' && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-teal-50 text-teal-800 border border-teal-200">
                                      Client Request{task.client?.companyName ? ` • ${task.client.companyName}` : ''}
                                    </span>
                                  )}
                                  {task.project && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                      {task.project.code}: {task.project.name}
                                    </span>
                                  )}
                                  {task.milestone && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      {task.milestone.title}
                                    </span>
                                  )}
                                  {!isClient && task.isClientVisible && task.source !== 'CLIENT' && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Client Visible
                                    </span>
                                  )}
                                </div>
                              )}
                              {task.description && (
                                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                  {task.description}
                                </p>
                              )}
                              {(commentCount > 0 || attachmentCount > 0) && (
                                <div className="flex items-center gap-3 mt-1">
                                  {commentCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                                      <MessageSquare className="w-3 h-3" />
                                      {commentCount} comment{commentCount === 1 ? '' : 's'}
                                    </span>
                                  )}
                                  {attachmentCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-blue-600 font-medium">
                                      <Paperclip className="w-3 h-3" />
                                      {attachmentCount} doc{attachmentCount === 1 ? '' : 's'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Priority */}
                            <td className="py-2.5 px-2.5 align-top">
                              <TaskPriorityBadge priority={task.priority} compact />
                            </td>

                            {/* Status (clickable only if caller can change status) */}
                            <td className="py-2.5 px-2.5 align-top">
                              {task.canChangeStatus !== false ? (
                                <button
                                  type="button"
                                  onClick={() => openStatusModal(task)}
                                  title="Click to update status"
                                  className="hover:opacity-80 transition-opacity"
                                >
                                  <TaskStatusBadge status={task.status} compact />
                                </button>
                              ) : (
                                <TaskStatusBadge status={task.status} compact />
                              )}
                            </td>

                            {/* Assigned To */}
                            <td className="py-2.5 px-2.5 align-top">
                              <TaskUserChip
                                user={resolveTaskDisplayAssignee(task)}
                                tone={isTaskAssignedToClient(task) ? 'slate' : 'blue'}
                              />
                            </td>

                            {/* Created By */}
                            <td className="py-2.5 px-2.5 align-top hidden xl:table-cell">
                              <TaskUserChip user={task.createdBy} fallback="—" tone="slate" />
                            </td>

                            {/* Due Date */}
                            <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                              {task.dueDate ? (
                                <div>
                                  <span
                                    className={`text-[11px] font-semibold block ${
                                      overdue ? 'text-rose-700' : 'text-slate-700'
                                    }`}
                                  >
                                    {formatShortDate(task.dueDate)}
                                  </span>
                                  {dueLabel && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 text-[10px] font-bold mt-0.5 ${
                                        overdue ? 'text-rose-600' : 'text-blue-600'
                                      }`}
                                    >
                                      {overdue && <AlertTriangle className="w-2.5 h-2.5" />}
                                      {dueLabel}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenDetail(task)}
                                  className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors"
                                  title="View Task"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {task.canChangeStatus !== false && (
                                  <button
                                    type="button"
                                    onClick={() => openStatusModal(task)}
                                    className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors"
                                    title="Update Status"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {task.canEdit !== false && (
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(task)}
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
                                    title="Edit Task"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {task.canDelete !== false && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteModalTask(task)}
                                    className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                                    title="Delete Task"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Server-Side Pagination Footer */}
              {pagination.total > 0 && (
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>
                      Showing <strong className="text-slate-900">{startIdx}–{endIdx}</strong> of{' '}
                      <strong className="text-slate-900">{pagination.total}</strong>{' '}
                      {overdueOnly ? 'overdue ' : ''}task{pagination.total === 1 ? '' : 's'}
                    </span>
                    {overdueOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverdueOnly(false);
                          setPage(1);
                        }}
                        className="px-2 py-0.5 border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100"
                      >
                        Clear overdue filter
                      </button>
                    )}
                    <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="px-2 py-1 border border-slate-300 bg-white text-[11px] font-semibold"
                    >
                      <option value={20}>20 / page</option>
                      <option value={50}>50 / page</option>
                      <option value={100}>100 / page</option>
                      <option value={200}>200 / page</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <span className="px-3 py-1.5 font-mono text-[11px] font-semibold bg-white border border-slate-200">
                      {pagination.page} / {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <CreateEditTaskModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingTask(null);
        }}
        editingTask={editingTask}
        assignableUsers={assignableUsers}
        clients={taskClientsList}
        currentUserId={user?.id}
        isClientPortal={isClient}
        clientProjects={clientProjectsList}
        defaultProjectId={projectFilter !== 'ALL' ? projectFilter : ''}
        onSuccess={(saved, mode) => {
          if (saved && mode === 'edit') {
            setBoardLoadedTasks((prev) =>
              prev.map((t) => (t.id === saved.id ? { ...t, ...saved } : t))
            );
          } else if (saved && mode === 'create' && viewMode === 'board' && boardPage > 1) {
            setBoardLoadedTasks((prev) =>
              prev.some((t) => t.id === saved.id) ? prev : [saved, ...prev]
            );
          }
          const num = saved?.taskNumber ? ` ${saved.taskNumber}` : '';
          notify(
            mode === 'create' ? `Task${num} created` : `Task${num} updated`,
            'success'
          );
        }}
      />

      <TaskStatusModal
        isOpen={Boolean(statusModalTask)}
        onClose={() => {
          setStatusModalTask(null);
          setStatusModalInitial(undefined);
        }}
        task={statusModalTask}
        initialStatus={statusModalInitial}
        onSuccess={(s, statusChanged = true) => {
          if (statusChanged && statusModalTask) {
            setBoardLoadedTasks((prev) =>
              prev.map((t) => (t.id === statusModalTask.id ? { ...t, status: s } : t))
            );
          }
          notify(
            statusChanged
              ? `Status updated to ${TASK_STATUS_META[s].label}`
              : 'Comment added to task',
            'success'
          );
        }}
      />

      <DeleteTaskModal
        isOpen={Boolean(deleteModalTask)}
        onClose={() => setDeleteModalTask(null)}
        task={deleteModalTask}
        onDeleted={() => {
          if (deleteModalTask) {
            setBoardLoadedTasks((prev) => prev.filter((t) => t.id !== deleteModalTask.id));
          }
          if (rawTasks.length <= 1 && page > 1) {
            setPage((p) => Math.max(1, p - 1));
          }
          notify('Task deleted successfully', 'success');
        }}
      />
    </div>
  );
};
