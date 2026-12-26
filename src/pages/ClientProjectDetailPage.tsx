import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus
} from 'lucide-react';
import { api } from '../services/api';
import { AttachmentList } from '../components/common/AttachmentUploader';
import { InlineProjectTaskPanel } from '../components/projects/InlineProjectTaskPanel';
import { CreateEditTaskModal } from '../modules/tasks/CreateEditTaskModal';
import { TaskPriorityBadge, TaskStatusBadge } from '../modules/tasks/TaskBadges';
import { TaskUserRef, formatShortDate } from '../modules/tasks/types';

function badgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'ON_HOLD':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const ClientProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [defaultMilestoneId, setDefaultMilestoneId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const projectQuery = useQuery({
    queryKey: ['clientProjectDetail', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/client/projects/${id}`)).data.data
  });

  const assigneesQuery = useQuery<TaskUserRef[]>({
    queryKey: ['taskAssignees'],
    queryFn: async () => (await api.get('/tasks/assignees')).data.data || []
  });

  if (projectQuery.isLoading) {
    return (
      <div className="p-16 text-center bg-white border border-slate-200">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">Loading project timeline...</p>
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <div className="bg-white border border-slate-200 p-10 text-center space-y-3 text-xs">
        <p className="font-bold text-rose-700">Project unavailable or access restricted.</p>
        <button
          onClick={() => navigate('/client/dashboard')}
          className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold"
        >
          Back to My Projects
        </button>
      </div>
    );
  }

  const project = projectQuery.data;
  const milestones = project.milestones || [];
  const updates = project.updates || [];
  const tasks = project.tasks || [];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/client/dashboard')}
              className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] px-1.5 py-0.5 bg-slate-100 border border-slate-200 font-bold text-slate-700">
                  {project.code}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-bold border ${badgeClass(project.status)}`}>
                  {project.status}
                </span>
              </div>
              <h1 className="text-base font-bold text-slate-900 mt-1">{project.name}</h1>
            </div>
          </div>

          <button
            onClick={() => {
              setDefaultMilestoneId('');
              setTaskModalOpen(true);
            }}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Task to Super Admin</span>
          </button>
        </div>

        {project.description && (
          <p className="text-xs text-slate-600 bg-slate-50 p-3 border border-slate-200">
            {project.description}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-500">Total Tasks</span>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {project.tasksSummary?.total ?? tasks.length}
            </p>
          </div>
          <div className="p-3 bg-amber-50/70 border border-amber-200">
            <span className="text-[10px] font-bold uppercase text-amber-700">Pending Tasks</span>
            <p className="text-lg font-bold text-amber-800 mt-0.5">
              {project.tasksSummary?.pending ??
                tasks.filter((t: any) => !['COMPLETED', 'CANCELLED'].includes(t.status)).length}
            </p>
          </div>
          <div className="p-3 bg-emerald-50/70 border border-emerald-200">
            <span className="text-[10px] font-bold uppercase text-emerald-700">Completed Tasks</span>
            <p className="text-lg font-bold text-emerald-800 mt-0.5">
              {project.tasksSummary?.completed ??
                tasks.filter((t: any) => t.status === 'COMPLETED').length}
            </p>
          </div>
        </div>
        {(project.startDate || project.expectedEndDate) && (
          <div className="flex flex-wrap gap-4 text-[11px] text-slate-500">
            {project.startDate && <span>Start: {formatShortDate(project.startDate)}</span>}
            {project.expectedEndDate && (
              <span>Expected Delivery: {formatShortDate(project.expectedEndDate)}</span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Milestones */}
        <div className="bg-white border border-slate-200 p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Milestones ({milestones.length})
          </h2>
          {milestones.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No milestones defined yet.</p>
          ) : (
            <div className="space-y-2">
              {milestones.map((m: any) => (
                <div key={m.id} className="p-3 border border-slate-200 flex items-start justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      {m.status === 'COMPLETED' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                      <span className="font-bold text-slate-900">{m.title}</span>
                    </div>
                    {m.description && <p className="text-slate-600 mt-1 ml-6">{m.description}</p>}
                    {m.dueDate && (
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 mt-1 ml-6">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Due: {formatShortDate(m.dueDate)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 text-[10px] font-bold border ${badgeClass(m.status)}`}>
                      {m.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDefaultMilestoneId(m.id);
                        setTaskModalOpen(true);
                      }}
                      className="px-2 py-0.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-semibold"
                      title="Assign a task for this milestone"
                    >
                      + Task
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Client-Visible Updates */}
        <div className="bg-white border border-slate-200 p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>Progress Updates ({updates.length})</span>
          </h2>
          {updates.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No updates posted yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {updates.map((u: any) => (
                <div key={u.id} className="p-3 border border-slate-200 bg-slate-50/50 space-y-1.5 text-xs">
                  <span className="font-bold text-slate-900">{u.title}</span>
                  <p className="text-slate-600 whitespace-pre-line">{u.message}</p>
                  {Array.isArray(u.attachments) && u.attachments.length > 0 && (
                    <AttachmentList
                      compact
                      attachments={u.attachments}
                      getDownloadUrl={(att) =>
                        `/projects/${project.id}/updates/${u.id}/attachments/${att.id}`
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
      </div>

      {/* Tasks Linked to This Project */}
      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-indigo-600" />
            <span>Project Tasks ({tasks.length})</span>
          </h2>
          <button
            onClick={() => navigate(`/tasks?projectId=${project.id}`)}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            View in Tasks Module
          </button>
        </div>

        {tasks.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No tasks submitted for this project yet.
          </p>
        ) : (
          <div className="space-y-2">
            {tasks.map((t: any) => {
              const isExpanded = selectedTaskId === t.id;
              const commentCount = t._count?.comments ?? 0;
              const docCount = t._count?.attachments ?? t.attachments?.length ?? 0;
              return (
                <div key={t.id} className="space-y-2">
                  <div
                    onClick={() => setSelectedTaskId(isExpanded ? null : t.id)}
                    className={`p-3 border cursor-pointer flex items-center justify-between gap-2 text-xs transition-colors ${
                      isExpanded
                        ? 'border-blue-400 bg-blue-50/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-500">{t.taskNumber}</span>
                        {t.milestone && (
                          <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            {t.milestone.title}
                          </span>
                        )}
                        {commentCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                            <MessageSquare className="w-3 h-3" /> {commentCount}
                          </span>
                        )}
                        {docCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 font-medium">
                            <Paperclip className="w-3 h-3" /> {docCount}
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-slate-900 truncate">{t.title}</p>
                      {t.dueDate && (
                        <p className="text-[10px] text-slate-500">Due: {formatShortDate(t.dueDate)}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <TaskPriorityBadge priority={t.priority} />
                      <TaskStatusBadge status={t.status} />
                      <span className="text-[10px] font-semibold text-blue-700">
                        {isExpanded ? 'Hide' : 'Discuss & Docs'}
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <InlineProjectTaskPanel
                      taskId={t.id}
                      isClientPortal={true}
                      onClose={() => setSelectedTaskId(null)}
                      onOpenFullPage={(taskId) => navigate(`/tasks/${taskId}`)}
                      onUpdated={() => {
                        queryClient.invalidateQueries({ queryKey: ['clientProjectDetail', id] });
                        queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CreateEditTaskModal
        isOpen={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setDefaultMilestoneId('');
        }}
        assignableUsers={assigneesQuery.data || []}
        clientProjects={[{ id: project.id, code: project.code, name: project.name }]}
        defaultProjectId={project.id}
        defaultMilestoneId={defaultMilestoneId}
        isClientPortal={true}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['clientProjectDetail', id] });
          queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
        }}
      />
    </div>
  );
};
