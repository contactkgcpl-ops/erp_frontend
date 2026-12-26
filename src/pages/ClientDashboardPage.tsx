import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Loader2,
  MessageSquare
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AttachmentList } from '../components/common/AttachmentUploader';
import { TaskPriorityBadge, TaskStatusBadge } from '../modules/tasks/TaskBadges';
import { formatShortDate } from '../modules/tasks/types';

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

export const ClientDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const dashboardQuery = useQuery({
    queryKey: ['clientDashboard'],
    queryFn: async () => (await api.get('/client/dashboard')).data.data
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
  const client = data.client || {};
  const kpi = data.kpi || {};
  const projects = data.projects || [];
  const recentUpdates = data.recentUpdates || [];
  const recentTasks = data.recentTasks || [];

  return (
    <div className="space-y-5">
      {/* Welcome Header */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">
              {client.companyName || user?.clientCompanyName || 'Client Portal'}
            </h1>
            <p className="text-xs text-slate-500">
              Welcome, <strong>{client.contactName || `${user?.firstName} ${user?.lastName || ''}`.trim()}</strong> — track your projects, milestones, updates, and tasks.
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate('/tasks')}
          className="px-4 py-2 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1.5"
        >
          <CheckSquare className="w-4 h-4" />
          <span>Open My Tasks</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Active / Total Projects</span>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {kpi.activeProjects ?? 0} <span className="text-xs font-normal text-slate-400">/ {kpi.totalProjects ?? 0}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Total Tasks</span>
          <p className="text-xl font-bold text-slate-900 mt-1">{kpi.totalTasksCount ?? 0}</p>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Milestones Completed</span>
          <p className="text-xl font-bold text-emerald-700 mt-1">
            {kpi.completedMilestones ?? 0}{' '}
            <span className="text-xs font-normal text-slate-400">/ {kpi.totalMilestones ?? 0}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Pending / Completed Tasks</span>
          <p className="text-xl font-bold text-amber-700 mt-1">
            {kpi.openTasksCount ?? 0} pending{' '}
            <span className="text-xs font-normal text-emerald-700">• {kpi.completedTasksCount ?? 0} completed</span>
          </p>
        </div>
      </div>

      {/* My Projects Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <FolderKanban className="w-4 h-4 text-blue-600" />
            <span>My Projects ({projects.length})</span>
          </h2>
        </div>

        {projects.length === 0 ? (
          <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
            No projects assigned to your portal yet. Your Administrator will add them soon.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p: any) => (
              <div
                key={p.id}
                onClick={() => navigate(`/client/projects/${p.id}`)}
                className="bg-white border border-slate-200 hover:border-blue-400 p-4 cursor-pointer transition-colors space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                      {p.code}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{p.name}</h3>
                  </div>
                  <span className={`px-2 py-0.5 text-[10px] font-bold border ${projectStatusClass(p.status)}`}>
                    {p.status}
                  </span>
                </div>

                {p.description && <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <span className="text-slate-500 font-medium">
                    Milestones: {p.completedMilestonesCount}/{p.milestonesCount}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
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
                </div>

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

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  {p.nextMilestone ? (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Next: <strong className="text-slate-800">{p.nextMilestone.title}</strong>
                      {p.nextMilestone.dueDate ? ` (${formatShortDate(p.nextMilestone.dueDate)})` : ''}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {(p.milestones || []).length > 0 ? 'All milestones completed' : 'Open project timeline'}
                    </span>
                  )}

                  <span className="text-blue-700 font-semibold flex items-center gap-1">
                    <span>View Details</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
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
            <div className="space-y-2.5">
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
                      getDownloadUrl={(att) => `/projects/${u.projectId}/updates/${u.id}/attachments/${att.id}`}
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
              No tasks yet. Go to <strong>My Tasks</strong> to submit a request to Super Admin.
            </p>
          ) : (
            <div className="space-y-2">
              {recentTasks.map((t: any) => (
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
                    {t.dueDate && (
                      <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        Due: {formatShortDate(t.dueDate)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <TaskStatusBadge status={t.status} />
                    <TaskPriorityBadge priority={t.priority} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
