import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Loader2, Save, CheckSquare, AlertCircle, Calendar, UserCheck, Building2, Flag } from 'lucide-react';
import { api } from '../../services/api';
import { AttachmentList, AttachmentUploader } from '../../components/common/AttachmentUploader';
import { SelectedAttachmentFile, buildMultipartFormData } from '../../utils/fileUpload';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskClientRef,
  TaskFormPayload,
  TaskItem,
  TaskMilestoneRef,
  TaskPriority,
  TaskStatus,
  TaskUserRef,
  formatShortDate,
  formatUserName,
  getApiErrorMessage,
  getTodayDateInputValue,
  toDateInputValue,
  toDateTimeLocalValue
} from './types';

interface CreateEditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTask?: TaskItem | null;
  assignableUsers: TaskUserRef[];
  clients?: TaskClientRef[];
  currentUserId?: string;
  isClientPortal?: boolean;
  clientProjects?: Array<{ id: string; code: string; name: string; clientId?: string }>;
  defaultProjectId?: string;
  defaultClientId?: string;
  defaultMilestoneId?: string;
  onSuccess?: (task: TaskItem, mode: 'create' | 'edit') => void;
}

export const CreateEditTaskModal: React.FC<CreateEditTaskModalProps> = ({
  isOpen,
  onClose,
  editingTask,
  assignableUsers,
  clients = [],
  currentUserId,
  isClientPortal = false,
  clientProjects = [],
  defaultProjectId = '',
  defaultClientId = '',
  defaultMilestoneId = '',
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const isEdit = Boolean(editingTask);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [taskDate, setTaskDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [taskFor, setTaskFor] = useState<'STAFF' | 'CLIENT'>('STAFF');
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [milestoneId, setMilestoneId] = useState('');
  const [isClientVisible, setIsClientVisible] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [attachments, setAttachments] = useState<SelectedAttachmentFile[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const editingTaskId = editingTask?.id || null;

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setAttachments([]);
    if (editingTask) {
      const hasClientContext = Boolean(
        editingTask.clientId ||
          editingTask.client?.id ||
          editingTask.projectId ||
          editingTask.project?.id ||
          editingTask.source === 'CLIENT'
      );
      setTitle(editingTask.title || '');
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority || 'MEDIUM');
      setStatus(editingTask.status || 'TODO');
      setTaskDate(toDateInputValue(editingTask.taskDate));
      setDueDate(toDateTimeLocalValue(editingTask.dueDate));
      setAssignedToId(editingTask.assignedToId || editingTask.assignedTo?.id || '');
      setTaskFor(hasClientContext ? 'CLIENT' : 'STAFF');
      setClientId(editingTask.clientId || editingTask.client?.id || '');
      setProjectId(editingTask.projectId || editingTask.project?.id || '');
      setMilestoneId(editingTask.milestoneId || editingTask.milestone?.id || '');
      setIsClientVisible(Boolean(editingTask.isClientVisible));
      setRemarks(editingTask.remarks || '');
    } else {
      const matchedProject = clientProjects.find((p) => p.id === defaultProjectId);
      const initialClientId = defaultClientId || matchedProject?.clientId || '';
      const initialTaskFor: 'STAFF' | 'CLIENT' =
        !isClientPortal && (Boolean(defaultProjectId) || Boolean(initialClientId))
          ? 'CLIENT'
          : 'STAFF';
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setStatus('TODO');
      setTaskDate(getTodayDateInputValue());
      setDueDate('');
      setAssignedToId(isClientPortal ? (assignableUsers[0]?.id || '') : (currentUserId || ''));
      setTaskFor(initialTaskFor);
      setClientId(initialClientId);
      setProjectId(defaultProjectId || '');
      setMilestoneId(defaultMilestoneId || '');
      setIsClientVisible(isClientPortal || initialTaskFor === 'CLIENT');
      setRemarks('');
    }
    // Intentionally reset only when modal opens or switches target task,
    // so background query refetches do not wipe unsaved form edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingTaskId, currentUserId, isClientPortal, defaultProjectId, defaultClientId, defaultMilestoneId]);

  const { data: projectMilestones = [], isFetching: milestonesFetching } = useQuery<TaskMilestoneRef[]>({
    queryKey: ['taskProjectMilestones', projectId],
    enabled: Boolean(isOpen && projectId && (isClientPortal || taskFor === 'CLIENT')),
    queryFn: async () => {
      try {
        const res = await api.get(`/projects/${projectId}/milestones`);
        return Array.isArray(res.data?.data) ? (res.data.data as TaskMilestoneRef[]) : [];
      } catch {
        return [];
      }
    }
  });

  useEffect(() => {
    if (isOpen && isClientPortal && !assignedToId && assignableUsers.length > 0) {
      setAssignedToId(assignableUsers[0].id);
    }
  }, [isOpen, isClientPortal, assignedToId, assignableUsers]);

  const mutation = useMutation({
    mutationFn: async (payload: TaskFormPayload) => {
      const { attachments: selectedFiles = [], ...fields } = payload;
      if (isEdit && editingTask) {
        const statusChanged = payload.status !== editingTask.status;
        const putFields = statusChanged
          ? { ...fields, status: editingTask.status }
          : fields;
        const body =
          selectedFiles.length > 0
            ? buildMultipartFormData(putFields, selectedFiles)
            : putFields;
        const res = await api.put(`/tasks/${editingTask.id}`, body);
        let saved = (res.data?.data as TaskItem) || editingTask;

        if (statusChanged) {
          try {
            const statusRes = await api.patch(`/tasks/${editingTask.id}/status`, {
              status: payload.status
            });
            saved = (statusRes.data?.data as TaskItem) || { ...saved, status: payload.status };
          } catch (statusErr: any) {
            queryClient.invalidateQueries({ queryKey: ['tasks'] });
            queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
            queryClient.invalidateQueries({ queryKey: ['taskDetail', editingTask.id] });
            throw new Error(
              `Task details saved, but status update failed: ${getApiErrorMessage(statusErr, 'Unable to update status')}`
            );
          }
        }

        return saved;
      }
      const body =
        selectedFiles.length > 0 ? buildMultipartFormData(fields, selectedFiles) : fields;
      const res = await api.post('/tasks', body);
      return res.data?.data as TaskItem;
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
      queryClient.invalidateQueries({ queryKey: ['projectDetail'] });
      queryClient.invalidateQueries({ queryKey: ['clientProjectDetail'] });
      queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
      if (editingTask) {
        queryClient.invalidateQueries({ queryKey: ['taskDetail', editingTask.id] });
      }
      onSuccess?.(saved, isEdit ? 'edit' : 'create');
      onClose();
    },
    onError: (err: any) => {
      setErrorMsg(getApiErrorMessage(err, `Failed to ${isEdit ? 'update' : 'create'} task`));
    }
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mutation.isPending, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Task title is required.');
      return;
    }

    const payload: TaskFormPayload = {
      title: trimmedTitle,
      priority,
      status
    };

    if (description.trim() || isEdit) payload.description = description.trim();
    if (taskDate) {
      payload.taskDate = taskDate;
    } else if (isEdit) {
      payload.taskDate = null;
    }
    if (dueDate) {
      const parsed = new Date(dueDate);
      if (Number.isNaN(parsed.getTime())) {
        setErrorMsg('Please enter a valid due date and time.');
        return;
      }
      if (taskDate) {
        const dueDatePart = toDateInputValue(dueDate);
        if (dueDatePart && dueDatePart < taskDate) {
          setErrorMsg('Due date cannot be earlier than the task date.');
          return;
        }
      }
      payload.dueDate = parsed.toISOString();
    } else if (isEdit) {
      payload.dueDate = null;
    }
    if (assignedToId) {
      payload.assignedToId = assignedToId;
    }

    if (isClientPortal) {
      if (projectId) {
        payload.projectId = projectId;
        if (milestoneId) payload.milestoneId = milestoneId;
        else if (isEdit) payload.milestoneId = null;
      } else if (isEdit) {
        payload.milestoneId = null;
      }
    } else if (taskFor === 'CLIENT') {
      if (!clientId && !projectId) {
        setErrorMsg('Please select a Client for this task.');
        return;
      }
      payload.clientId = clientId || null;
      payload.projectId = projectId || null;
      payload.milestoneId = projectId && milestoneId ? milestoneId : null;
      payload.isClientVisible = isClientVisible;
    } else {
      payload.clientId = null;
      payload.projectId = null;
      payload.milestoneId = null;
      payload.isClientVisible = false;
    }

    if (remarks.trim() || isEdit) payload.remarks = remarks.trim();
    if (attachments.length > 0) payload.attachments = attachments;

    mutation.mutate(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !mutation.isPending) {
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-2xl border border-slate-300 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 text-white flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                {isEdit
                  ? `Edit Task — ${editingTask?.taskNumber || ''}`
                  : isClientPortal
                    ? 'Assign Task to Super Admin'
                    : 'Create New Task'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isEdit
                  ? 'Update task details, priority, schedule, or assignee.'
                  : isClientPortal
                    ? 'Submit a task request directly to your project Super Administrator.'
                    : 'Only title is required. Leave assignee empty to assign to yourself.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
          <div className="overflow-y-auto p-5 space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
              Task Title <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              maxLength={250}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow up with client for order confirmation"
              className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add action details, context, or expected outcome..."
              className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 resize-none"
            />
          </div>

          {/* Priority & Status */}
          <div className={`grid grid-cols-1 ${isClientPortal && !isEdit ? '' : 'sm:grid-cols-2'} gap-4`}>
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                Priority
              </label>
              <div className="grid grid-cols-4 gap-1">
                {TASK_PRIORITIES.map((p) => {
                  const meta = TASK_PRIORITY_META[p];
                  const active = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`py-2 px-1 border text-[10px] font-bold uppercase tracking-wide transition-colors ${
                        active
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {(!isClientPortal || isEdit) && (
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  disabled={isClientPortal}
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 disabled:bg-slate-100"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Task For Toggle (Staff vs Client) for Internal Staff/Admin */}
          {!isClientPortal && (
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                Task For
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={editingTask?.source === 'CLIENT'}
                  onClick={() => {
                    setTaskFor('STAFF');
                    setClientId('');
                    setProjectId('');
                    setMilestoneId('');
                    setIsClientVisible(false);
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 border text-xs font-bold transition-colors ${
                    taskFor === 'STAFF'
                      ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>For Staff (Internal)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaskFor('CLIENT');
                    if (!isEdit) setIsClientVisible(true);
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 border text-xs font-bold transition-colors ${
                    taskFor === 'CLIENT'
                      ? 'bg-teal-600 text-white border-teal-700 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>For Client</span>
                </button>
              </div>
            </div>
          )}

          {/* Client Selector + Optional Project when Task For = CLIENT (Admin/Staff) */}
          {!isClientPortal && taskFor === 'CLIENT' && (
            <div className="p-3.5 bg-teal-50/40 border border-teal-200 space-y-3">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                  <Building2 className="w-3 h-3 inline mr-1 -mt-0.5 text-teal-600" />
                  Assign To Client <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={clientId}
                  onChange={(e) => {
                    const nextClientId = e.target.value;
                    setClientId(nextClientId);
                    if (projectId) {
                      const currentProj = clientProjects.find((p) => p.id === projectId);
                      if (currentProj?.clientId && currentProj.clientId !== nextClientId) {
                        setProjectId('');
                        setMilestoneId('');
                      }
                    }
                    if (!isEdit) setIsClientVisible(true);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                >
                  <option value="">Select a Client...</option>
                  {editingTask?.client &&
                    !clients.some((c) => c.id === editingTask.client?.id) && (
                      <option value={editingTask.client.id}>
                        {editingTask.client.companyName}
                        {editingTask.client.contactName ? ` — ${editingTask.client.contactName}` : ''}
                      </option>
                    )}
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName}
                      {c.contactName ? ` — ${c.contactName}` : ''}
                      {c.email ? ` (${c.email})` : ''}
                    </option>
                  ))}
                </select>
                {clients.length === 0 && (
                  <p className="text-[10px] text-amber-700 mt-1">
                    No active Client users found. Create a Client user in Users &amp; Roles first.
                  </p>
                )}
              </div>

              {clientProjects.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                    Related Project (Optional)
                  </label>
                  <select
                    value={projectId}
                    onChange={(e) => {
                      const nextProjId = e.target.value;
                      setProjectId(nextProjId);
                      setMilestoneId('');
                      const picked = clientProjects.find((p) => p.id === nextProjId);
                      if (picked?.clientId) {
                        setClientId(picked.clientId);
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  >
                    <option value="">General Client Task (No specific project)</option>
                    {clientProjects
                      .filter((p) => !clientId || !p.clientId || p.clientId === clientId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {projectId && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                    <Flag className="w-3 h-3 inline mr-1 -mt-0.5 text-teal-600" />
                    Milestone (Optional)
                  </label>
                  <select
                    value={milestoneId}
                    onChange={(e) => setMilestoneId(e.target.value)}
                    disabled={milestonesFetching}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-600 disabled:bg-slate-100"
                  >
                    <option value="">
                      {milestonesFetching ? 'Loading milestones...' : 'No Specific Milestone'}
                    </option>
                    {editingTask?.milestone &&
                      !projectMilestones.some((m) => m.id === editingTask.milestone?.id) && (
                        <option value={editingTask.milestone.id}>
                          {editingTask.milestone.title}
                        </option>
                      )}
                    {projectMilestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                        {m.status ? ` (${m.status})` : ''}
                        {m.dueDate ? ` — Due ${formatShortDate(m.dueDate)}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editingTask?.source !== 'CLIENT' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isClientVisible}
                    onChange={(e) => setIsClientVisible(e.target.checked)}
                    className="rounded-none border-slate-300 text-teal-600"
                  />
                  <span>Visible in Client Portal (Client can view, comment &amp; upload docs)</span>
                </label>
              )}
            </div>
          )}

          {/* Client Portal: Project & Milestone Selectors for logged-in Client */}
          {isClientPortal && (clientProjects.length > 0 || projectId) && (
            <div className="p-3.5 bg-blue-50/40 border border-blue-200 space-y-3">
              {clientProjects.length > 0 && !isEdit && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                    Related Project (Optional)
                  </label>
                  <select
                    value={projectId}
                    onChange={(e) => {
                      setProjectId(e.target.value);
                      setMilestoneId('');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value="">General Request / No Specific Project</option>
                    {clientProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {projectId && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                    <Flag className="w-3 h-3 inline mr-1 -mt-0.5 text-blue-600" />
                    Milestone (Optional)
                  </label>
                  <select
                    value={milestoneId}
                    onChange={(e) => setMilestoneId(e.target.value)}
                    disabled={milestonesFetching}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 disabled:bg-slate-100"
                  >
                    <option value="">
                      {milestonesFetching ? 'Loading milestones...' : 'No Specific Milestone'}
                    </option>
                    {editingTask?.milestone &&
                      !projectMilestones.some((m) => m.id === editingTask.milestone?.id) && (
                        <option value={editingTask.milestone.id}>
                          {editingTask.milestone.title}
                        </option>
                      )}
                    {projectMilestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                        {m.status ? ` (${m.status})` : ''}
                        {m.dueDate ? ` — Due ${formatShortDate(m.dueDate)}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                <Calendar className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400" />
                Task Date
              </label>
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                <Calendar className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400" />
                Due Date & Time
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Assignee (Master Admin for Client Portal, Staff/Coordinator for Staff) */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
              <UserCheck className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400" />
              {isClientPortal
                ? 'Assign To (Master Admin)'
                : taskFor === 'CLIENT'
                  ? 'Internal Coordinator (Staff)'
                  : 'Assign To (Staff)'}
            </label>
            <select
              required={isClientPortal}
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            >
              {!isClientPortal && (!currentUserId || !assignableUsers.some((u) => u.id === currentUserId)) && (
                <option value="">
                  {isEdit ? 'Keep current assignee' : 'Assign to myself (default)'}
                </option>
              )}
              {isClientPortal && assignableUsers.length === 0 && (
                <option value="">No Master Admin available</option>
              )}
              {editingTask?.assignedTo &&
                !assignableUsers.some((u) => u.id === editingTask.assignedTo?.id) && (
                  <option value={editingTask.assignedTo.id}>
                    {formatUserName(editingTask.assignedTo)}
                    {isClientPortal ? ' (Master Admin)' : ''}
                    {editingTask.assignedTo.email ? ` — ${editingTask.assignedTo.email}` : ''}
                  </option>
                )}
              {assignableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {formatUserName(u)}
                  {u.id === currentUserId ? ' (You)' : isClientPortal ? ' (Master Admin)' : ''}
                  {u.email ? ` — ${u.email}` : ''}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              {isClientPortal
                ? 'Client requests are assigned directly to your Master Admin.'
                : taskFor === 'CLIENT'
                  ? 'Choose which team member manages follow-up on this Client task.'
                  : 'Parent users can assign tasks to sub-users; Super Admins can assign across the company.'}
            </p>
          </div>

          {/* Documents / Attachments */}
          <div className="space-y-2 pt-1">
            {isEdit && editingTask && Array.isArray(editingTask.attachments) && editingTask.attachments.length > 0 && (
              <div className="space-y-1">
                <span className="block font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Existing Documents ({editingTask.attachments.length})
                </span>
                <AttachmentList
                  compact
                  attachments={editingTask.attachments}
                  getDownloadUrl={(att) => `/tasks/${editingTask.id}/attachments/${att.id}`}
                />
              </div>
            )}
            <AttachmentUploader
              label={isEdit ? 'Upload Additional Documents' : 'Task Documents (Optional)'}
              files={attachments}
              onChange={setAttachments}
              disabled={mutation.isPending}
            />
          </div>

          {/* Remarks */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
              Remarks
            </label>
            <input
              type="text"
              maxLength={1000}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Priority lead, confirm dispatch schedule..."
              className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>
          </div>

          {/* Sticky Footer Buttons */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="px-4 py-2 border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors disabled:opacity-60"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEdit ? 'Saving...' : 'Creating...'}</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{isEdit ? 'Save Changes' : 'Create Task'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
