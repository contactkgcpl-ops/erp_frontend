import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flag,
  FolderKanban,
  Loader2,
  MessageSquare,
  Plus,
  AlertTriangle,
  Sparkles,
  UserCheck
} from 'lucide-react';
import {
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { api } from '../services/api';
import { AttachmentList } from '../components/common/AttachmentUploader';
import { CreateEditTaskModal } from '../modules/tasks/CreateEditTaskModal';
import { TaskPriorityBadge, TaskStatusBadge } from '../modules/tasks/TaskBadges';
import {
  TaskUserRef,
  formatShortDate,
  formatUserName,
  isTaskAssignedToClient,
  resolveTaskDisplayAssignee
} from '../modules/tasks/types';

function projectStatusClass(status: string): string {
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

function formatDeliveryPill(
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

function computeTimelineFallback(p: any): {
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

function computeMilestoneBreakdown(p: any) {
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

export const ClientDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: ['clientDashboard'],
    queryFn: async () => (await api.get('/client/dashboard')).data.data
  });

  const assigneesQuery = useQuery<TaskUserRef[]>({
    queryKey: ['taskAssignees'],
    queryFn: async () => (await api.get('/tasks/assignees')).data.data || []
  });

  if (dashboardQuery.isLoading) {
    return (
      <div className="p-16 text-center bg-white border border-slate-200">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">Loading your client portal...</p>
      </div>
    );
  }

  const data = dashboardQuery.data || {};
  const kpi = data.kpi || {};
  const projects = data.projects || [];
  const upcomingMilestones = data.upcomingMilestones || [];
  const actionRequiredTasks = data.actionRequiredTasks || [];
  const recentUpdates = data.recentUpdates || [];
  const recentTasks = data.recentTasks || [];

  const projectAnalytics = projects.map((p: any) => ({
    project: p,
    ms: computeMilestoneBreakdown(p),
    tl: computeTimelineFallback(p)
  }));

  const aggregatedMs = projectAnalytics.reduce(
    (acc: { total: number; completed: number; inProgress: number; todo: number }, item: any) => ({
      total: acc.total + item.ms.total,
      completed: acc.completed + item.ms.completed,
      inProgress: acc.inProgress + item.ms.inProgress,
      todo: acc.todo + item.ms.todo
    }),
    { total: 0, completed: 0, inProgress: 0, todo: 0 }
  );

  const totalMilestones =
    aggregatedMs.total > 0 ? aggregatedMs.total : Number(kpi.totalMilestones || 0);
  const completedMilestones =
    aggregatedMs.total > 0 ? aggregatedMs.completed : Number(kpi.completedMilestones || 0);
  const inProgressMilestones =
    aggregatedMs.total > 0 ? aggregatedMs.inProgress : Number(kpi.inProgressMilestones || 0);
  const todoMilestones =
    aggregatedMs.total > 0
      ? aggregatedMs.todo
      : Number(
          kpi.todoMilestones ?? Math.max(0, totalMilestones - completedMilestones - inProgressMilestones)
        );
  const pendingMilestones = Math.max(0, totalMilestones - completedMilestones);
  const milestoneDonePct =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 1000) / 10 : 0;
  const milestoneInProgressPct =
    totalMilestones > 0 ? Math.round((inProgressMilestones / totalMilestones) * 1000) / 10 : 0;
  const milestoneTodoPct =
    totalMilestones > 0
      ? Math.max(0, Math.round((100 - milestoneDonePct - milestoneInProgressPct) * 10) / 10)
      : 0;
  const milestonePendingPct =
    totalMilestones > 0 ? Math.max(0, Math.round((100 - milestoneDonePct) * 10) / 10) : 0;

  const pieData =
    totalMilestones > 0
      ? [
          { name: 'Completed', value: completedMilestones, color: '#10b981' },
          { name: 'In Progress', value: inProgressMilestones, color: '#3b82f6' },
          { name: 'To Do', value: todoMilestones, color: '#f59e0b' }
        ].filter((d) => d.value > 0)
      : [{ name: 'No Milestones', value: 1, color: '#e2e8f0' }];

  const projectBarData = projectAnalytics.slice(0, 6).map(({ project, ms }: any) => ({
    code: project.code || project.name,
    name: project.name,
    Completed: ms.donePct,
    'In Progress': ms.inProgressPct,
    'To Do': ms.todoPct
  }));

  const fallbackNearest = projectAnalytics
    .filter(({ project, tl }: any) => tl.remainingDays !== null && project.status !== 'COMPLETED')
    .sort((a: any, b: any) => (a.tl.remainingDays ?? 99999) - (b.tl.remainingDays ?? 99999))[0];

  const nearestDelivery =
    kpi.nearestDelivery ||
    (fallbackNearest
      ? {
          projectId: fallbackNearest.project.id,
          projectCode: fallbackNearest.project.code,
          projectName: fallbackNearest.project.name,
          expectedEndDate: fallbackNearest.project.expectedEndDate,
          ...fallbackNearest.tl
        }
      : null);
  const nearestPill = nearestDelivery
    ? formatDeliveryPill(nearestDelivery.remainingDays, nearestDelivery.deliveryState)
    : null;

  return (
    <div className="space-y-5">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        <div className="bg-white border border-slate-200 border-t-4 border-t-blue-600 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Active Projects</span>
            <FolderKanban className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">
            {kpi.activeProjects ?? 0}{' '}
            <span className="text-xs font-medium text-slate-400">/ {kpi.totalProjects ?? 0} total</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpi.completedProjects ?? 0} completed project{(kpi.completedProjects ?? 0) === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-t-4 border-t-emerald-600 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Milestone Progress</span>
            <Flag className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1.5">
            {milestoneDonePct}%{' '}
            <span className="text-xs font-medium text-slate-400">
              ({completedMilestones}/{totalMilestones})
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingMilestones} milestone{pendingMilestones === 1 ? '' : 's'} remaining ({milestonePendingPct}%)
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-t-4 border-t-amber-500 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Tasks Status</span>
            <CheckSquare className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">
            {kpi.openTasksCount ?? 0}{' '}
            <span className="text-xs font-medium text-amber-700">pending</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpi.completedTasksCount ?? 0} completed • {kpi.totalTasksCount ?? 0} total tasks
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-t-4 border-t-indigo-600 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Next Delivery</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          {nearestDelivery && nearestPill ? (
            <>
              <p
                className={`text-lg font-bold mt-1.5 truncate ${
                  nearestDelivery.deliveryState === 'OVERDUE'
                    ? 'text-rose-700'
                    : nearestDelivery.deliveryState === 'DUE_SOON'
                      ? 'text-amber-700'
                      : 'text-indigo-700'
                }`}
              >
                {nearestPill.label}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {nearestDelivery.projectCode}
                {nearestDelivery.expectedEndDate
                  ? ` • Due ${formatShortDate(nearestDelivery.expectedEndDate)}`
                  : ''}
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-bold text-slate-800 mt-1.5">On Schedule</p>
              <p className="text-[11px] text-slate-400 mt-1">No upcoming delivery deadline</p>
            </>
          )}
        </div>
      </div>

      {/* Analytics Row: Milestone Progress Graph + Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Milestone Completion vs Pending Graph */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Milestone Completion Overview</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Completed % vs Pending % across your project milestones
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                {milestoneDonePct}% Done
              </span>
              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200">
                {milestoneInProgressPct}% In Progress
              </span>
              <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200">
                {milestoneTodoPct}% To Do
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Donut Chart */}
            <div className="md:col-span-5 relative h-44 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={70}
                    paddingAngle={totalMilestones > 0 ? 3 : 0}
                    stroke="none"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any, name: any) => [`${val} milestone(s)`, name]}
                    contentStyle={{ fontSize: '11px', borderRadius: 0 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-bold text-slate-900">{milestoneDonePct}%</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Completed
                </span>
              </div>
            </div>

            {/* Breakdown + Project-wise Bar Graph */}
            <div className="md:col-span-7 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-emerald-50/70 border border-emerald-200">
                  <span className="text-[10px] font-bold uppercase text-emerald-700">Completed</span>
                  <p className="text-base font-bold text-emerald-800 mt-0.5">{completedMilestones}</p>
                  <span className="text-[10px] text-emerald-700">{milestoneDonePct}%</span>
                </div>
                <div className="p-2.5 bg-blue-50/70 border border-blue-200">
                  <span className="text-[10px] font-bold uppercase text-blue-700">In Progress</span>
                  <p className="text-base font-bold text-blue-800 mt-0.5">{inProgressMilestones}</p>
                  <span className="text-[10px] text-blue-700">
                    {totalMilestones > 0
                      ? `${Math.round((inProgressMilestones / totalMilestones) * 1000) / 10}%`
                      : '0%'}
                  </span>
                </div>
                <div className="p-2.5 bg-amber-50/70 border border-amber-200">
                  <span className="text-[10px] font-bold uppercase text-amber-800">To Do</span>
                  <p className="text-base font-bold text-amber-900 mt-0.5">{todoMilestones}</p>
                  <span className="text-[10px] text-amber-800">
                    {totalMilestones > 0
                      ? `${Math.round((todoMilestones / totalMilestones) * 1000) / 10}%`
                      : '0%'}
                  </span>
                </div>
              </div>

              {projectBarData.length > 0 && totalMilestones > 0 && (
                <div className="pt-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Project-wise Milestone Split (%)
                  </p>
                  <div className="h-24">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={projectBarData}
                        layout="vertical"
                        margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
                      >
                        <XAxis type="number" domain={[0, 100]} hide />
                        <YAxis
                          type="category"
                          dataKey="code"
                          width={84}
                          tick={{ fontSize: 10, fill: '#475569' }}
                        />
                        <Tooltip
                          formatter={(val: any, name: any) => [`${val}%`, name]}
                          contentStyle={{ fontSize: '11px', borderRadius: 0 }}
                        />
                        <Bar dataKey="Completed" stackId="a" fill="#10b981" barSize={14} />
                        <Bar dataKey="In Progress" stackId="a" fill="#3b82f6" barSize={14} />
                        <Bar dataKey="To Do" stackId="a" fill="#f59e0b" barSize={14} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Upcoming Milestones & Deadlines */}
        <div className="lg:col-span-5 bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Upcoming Milestones</span>
              </h2>
              <p className="text-[11px] text-slate-500">Next deliverables &amp; target dates</p>
            </div>
            <button
              onClick={() => setTaskModalOpen(true)}
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Raise Task</span>
            </button>
          </div>

          {upcomingMilestones.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
              All milestones are completed!
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
              {upcomingMilestones.map((m: any) => {
                const pill = formatDeliveryPill(m.daysRemaining, m.status);
                return (
                  <div
                    key={m.id}
                    onClick={() => navigate(`/client/projects/${m.projectId}`)}
                    className="p-2.5 border border-slate-200 hover:border-blue-300 hover:bg-slate-50/70 cursor-pointer flex items-center justify-between gap-2 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 border border-blue-200">
                          {m.projectCode}
                        </span>
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold border ${projectStatusClass(m.status)}`}>
                          {m.status}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900 truncate mt-1">{m.title}</p>
                      {m.dueDate && (
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Due: {formatShortDate(m.dueDate)}
                        </p>
                      )}
                    </div>
                    {m.daysRemaining !== null && m.daysRemaining !== undefined && (
                      <span className={`px-2 py-0.5 text-[10px] font-bold border shrink-0 ${pill.className}`}>
                        {m.daysRemaining < 0
                          ? `${Math.abs(m.daysRemaining)}d Overdue`
                          : m.daysRemaining === 0
                            ? 'Today'
                            : `${m.daysRemaining}d Left`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Action Required From Client (Tasks created by Admin for this Client) */}
      {actionRequiredTasks.length > 0 && (
        <div className="bg-teal-50/40 border border-teal-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-teal-700" />
                <span>Action Required From You ({actionRequiredTasks.length})</span>
              </h2>
              <p className="text-[11px] text-teal-700">
                Tasks assigned to you by the Administrator — click any item to reply or upload documents.
              </p>
            </div>
            <button
              onClick={() => navigate('/tasks')}
              className="text-xs font-bold text-teal-800 hover:underline"
            >
              View All Tasks →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {actionRequiredTasks.map((t: any) => {
              const displayAssignee = resolveTaskDisplayAssignee(t);
              return (
                <div
                  key={t.id}
                  onClick={() => navigate(`/tasks/${t.id}`)}
                  className="bg-white p-3 border border-teal-200 hover:border-teal-400 cursor-pointer flex items-center justify-between gap-2 text-xs transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-teal-800">
                        {t.taskNumber}
                      </span>
                      {t.project && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                          {t.project.code}
                        </span>
                      )}
                      {t.milestone && (
                        <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          {t.milestone.title}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-900 truncate mt-1">{t.title}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Assigned To: <strong className="text-teal-800">{formatUserName(displayAssignee)}</strong>
                      {t.createdBy ? ` • By ${formatUserName(t.createdBy)}` : ''}
                      {t.dueDate ? ` • Due ${formatShortDate(t.dueDate)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <TaskStatusBadge status={t.status} compact />
                    <TaskPriorityBadge priority={t.priority} compact />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* My Projects Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <FolderKanban className="w-4 h-4 text-blue-600" />
            <span>My Projects ({projects.length})</span>
          </h2>
          <button
            onClick={() => navigate('/tasks')}
            className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1"
          >
            <span>Open Full Task Board</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
            No projects assigned to your portal yet. Your Administrator will add them soon.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projectAnalytics.map(({ project: p, ms, tl }: any) => {
              const deliveryPill = formatDeliveryPill(tl.remainingDays, tl.deliveryState);

              return (
                <div
                  key={p.id}
                  onClick={() => navigate(`/client/projects/${p.id}`)}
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
                                <span className="text-[10px] text-slate-400">
                                  {formatShortDate(m.dueDate)}
                                </span>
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
            })}
          </div>
        )}
      </div>

      {/* Bottom Split: Recent Progress Updates & Recent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Progress Updates */}
        <div className="bg-white border border-slate-200 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>Recent Project Updates</span>
          </h3>
          {recentUpdates.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No updates posted yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {recentUpdates.map((u: any) => (
                <div key={u.id} className="p-3 border border-slate-200 bg-slate-50/50 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{u.title}</span>
                    <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 border border-blue-200">
                      {u.projectCode || u.projectName}
                    </span>
                  </div>
                  <p className="text-slate-600 whitespace-pre-line">{u.message}</p>
                  {Array.isArray(u.attachments) && u.attachments.length > 0 && (
                    <AttachmentList
                      compact
                      attachments={u.attachments}
                      getDownloadUrl={(att) =>
                        `/projects/${u.projectId}/updates/${u.id}/attachments/${att.id}`
                      }
                    />
                  )}
                  <p className="text-[10px] text-slate-400">
                    {new Date(u.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Tasks */}
        <div className="bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-indigo-600" />
              <span>Recent Tasks</span>
            </h3>
            <button
              onClick={() => navigate('/tasks')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Open Full Task Board
            </button>
          </div>
          {recentTasks.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No tasks yet. Click <strong>Raise Task</strong> above to submit a request to Master Admin.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {recentTasks.map((t: any) => {
                const displayAssignee = resolveTaskDisplayAssignee(t);
                const assignedToClient = isTaskAssignedToClient(t);
                return (
                  <div
                    key={t.id}
                    onClick={() => navigate(`/tasks/${t.id}`)}
                    className="p-2.5 border border-slate-200 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-500">{t.taskNumber}</span>
                        {t.project && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200">
                            {t.project.code}
                          </span>
                        )}
                        {t.milestone && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                            {t.milestone.title}
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-slate-900 truncate mt-0.5">{t.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-slate-400" />
                          Assigned To:{' '}
                          <strong className={assignedToClient ? 'text-teal-700' : 'text-blue-700'}>
                            {formatUserName(displayAssignee)}
                          </strong>
                        </span>
                        {t.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Due: {formatShortDate(t.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <TaskStatusBadge status={t.status} />
                      <TaskPriorityBadge priority={t.priority} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CreateEditTaskModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        assignableUsers={assigneesQuery.data || []}
        clientProjects={projects.map((p: any) => ({ id: p.id, code: p.code, name: p.name }))}
        isClientPortal={true}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
          queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
        }}
      />
    </div>
  );
};
