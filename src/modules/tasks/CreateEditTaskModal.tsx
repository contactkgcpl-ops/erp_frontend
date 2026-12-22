import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Loader2, Save, CheckSquare, AlertCircle, Calendar, UserCheck } from 'lucide-react';
import { api } from '../../services/api';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskFormPayload,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskUserRef,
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
  currentUserId?: string;
  onSuccess?: (task: TaskItem, mode: 'create' | 'edit') => void;
}

export const CreateEditTaskModal: React.FC<CreateEditTaskModalProps> = ({
  isOpen,
  onClose,
  editingTask,
  assignableUsers,
  currentUserId,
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
  const [remarks, setRemarks] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const editingTaskId = editingTask?.id || null;

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingTask) {
      setTitle(editingTask.title || '');
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority || 'MEDIUM');
      setStatus(editingTask.status || 'TODO');
      setTaskDate(toDateInputValue(editingTask.taskDate));
      setDueDate(toDateTimeLocalValue(editingTask.dueDate));
      setAssignedToId(editingTask.assignedToId || editingTask.assignedTo?.id || '');
      setRemarks(editingTask.remarks || '');
    } else {
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setStatus('TODO');
      setTaskDate(getTodayDateInputValue());
      setDueDate('');
      setAssignedToId(currentUserId || '');
      setRemarks('');
    }
    // Intentionally reset only when modal opens or switches target task,
    // so background query refetches do not wipe unsaved form edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingTaskId, currentUserId]);

  const mutation = useMutation({
    mutationFn: async (payload: TaskFormPayload) => {
      if (isEdit && editingTask) {
        const statusChanged = payload.status !== editingTask.status;
        const putPayload: TaskFormPayload = statusChanged
          ? { ...payload, status: editingTask.status }
          : payload;
        const res = await api.put(`/tasks/${editingTask.id}`, putPayload);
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
      const res = await api.post('/tasks', payload);
      return res.data?.data as TaskItem;
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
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
    if (remarks.trim() || isEdit) payload.remarks = remarks.trim();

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
                {isEdit ? `Edit Task — ${editingTask?.taskNumber || ''}` : 'Create New Task'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isEdit
                  ? 'Update task details, priority, schedule, or assignee.'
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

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

          {/* Assignee */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1.5">
              <UserCheck className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400" />
              Assign To
            </label>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            >
              {(!currentUserId || !assignableUsers.some((u) => u.id === currentUserId)) && (
                <option value="">
                  {isEdit ? 'Keep current assignee' : 'Assign to myself (default)'}
                </option>
              )}
              {editingTask?.assignedTo &&
                !assignableUsers.some((u) => u.id === editingTask.assignedTo?.id) && (
                  <option value={editingTask.assignedTo.id}>
                    {formatUserName(editingTask.assignedTo)}
                    {editingTask.assignedTo.email ? ` — ${editingTask.assignedTo.email}` : ''}
                  </option>
                )}
              {assignableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {formatUserName(u)}
                  {u.id === currentUserId ? ' (You)' : ''}
                  {u.email ? ` — ${u.email}` : ''}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              Parent users can assign tasks to sub-users; Super Admins can assign across the company.
            </p>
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
