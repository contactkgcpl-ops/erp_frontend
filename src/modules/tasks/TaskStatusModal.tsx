import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Loader2, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import {
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskItem,
  TaskStatus,
  getApiErrorMessage
} from './types';

interface TaskStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: TaskItem | null;
  initialStatus?: TaskStatus;
  onSuccess?: (newStatus: TaskStatus, statusChanged?: boolean) => void;
}

export const TaskStatusModal: React.FC<TaskStatusModalProps> = ({
  isOpen,
  onClose,
  task,
  initialStatus,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [comment, setComment] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && task) {
      setStatus(initialStatus || task.status);
      setComment('');
      setErrorMsg(null);
    }
  }, [isOpen, task, initialStatus]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!task) {
        throw new Error('No task selected.');
      }
      const trimmedComment = comment.trim();
      const statusChanged = status !== task.status;

      if (!statusChanged && trimmedComment) {
        await api.post(`/tasks/${task.id}/comments`, { comment: trimmedComment });
        return { statusChanged: false, nextStatus: status };
      }

      const body: { status: TaskStatus; comment?: string } = { status };
      if (trimmedComment) body.comment = trimmedComment;
      await api.patch(`/tasks/${task.id}/status`, body);
      return { statusChanged: true, nextStatus: status };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
      if (task) {
        queryClient.invalidateQueries({ queryKey: ['taskDetail', task.id] });
      }
      onSuccess?.(result.nextStatus, result.statusChanged);
      onClose();
    },
    onError: (err: any) => {
      setErrorMsg(getApiErrorMessage(err, 'Failed to update task status'));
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

  if (!isOpen || !task) return null;

  const isCommentOnly = status === task.status && Boolean(comment.trim());
  const hasChanges = status !== task.status || Boolean(comment.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) {
      setErrorMsg('Select a different status or add a comment before updating.');
      return;
    }
    setErrorMsg(null);
    mutation.mutate();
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
      <div className="bg-white w-full max-w-md border border-slate-300 shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Update Task Status</h3>
              <p className="text-[11px] text-slate-500 truncate max-w-[280px]">
                {task.taskNumber} — {task.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              Select New Status
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {TASK_STATUSES.map((s) => {
                const meta = TASK_STATUS_META[s];
                const active = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`flex items-center justify-between px-3 py-2 border text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <span className={`w-2 h-2 ${meta.dot}`} />
                      {meta.label}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                  </button>
                );
              })}
            </div>
            {status === 'COMPLETED' && task.status !== 'COMPLETED' && (
              <p className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 mt-2">
                Marking as Completed will automatically record the completion timestamp.
              </p>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Status Comment (Optional)
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="e.g. Finished client follow-up, awaiting PO..."
              className="w-full px-3 py-2 border border-slate-300 text-xs focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 resize-none"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || !hasChanges}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {mutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isCommentOnly ? 'Add Comment' : 'Update Status'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
