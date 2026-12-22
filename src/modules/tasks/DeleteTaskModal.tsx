import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, X, Loader2, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { TaskItem, getApiErrorMessage } from './types';

interface DeleteTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: TaskItem | null;
  onDeleted?: (taskId: string) => void;
}

export const DeleteTaskModal: React.FC<DeleteTaskModalProps> = ({
  isOpen,
  onClose,
  task,
  onDeleted
}) => {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) setErrorMsg(null);
  }, [isOpen]);

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!task) {
        throw new Error('No task selected for deletion.');
      }
      await api.delete(`/tasks/${task.id}`);
    },
    onSuccess: async () => {
      const deletedId = task?.id || '';
      if (deletedId) {
        await queryClient.cancelQueries({ queryKey: ['taskDetail', deletedId] });
      }
      onDeleted?.(deletedId);
      onClose();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
      if (deletedId) {
        queryClient.removeQueries({ queryKey: ['taskDetail', deletedId] });
      }
    },
    onError: (err: any) => {
      setErrorMsg(getApiErrorMessage(err, 'Failed to delete task'));
    }
  });

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteMutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, deleteMutation.isPending, onClose]);

  if (!isOpen || !task) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleteMutation.isPending) {
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-md border border-slate-300 shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 bg-rose-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-rose-700">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="text-sm font-bold">Delete Task</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleteMutation.isPending}
            className="p-1 text-rose-400 hover:text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-700">
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700">
              {errorMsg}
            </div>
          )}
          <p className="leading-relaxed">
            Are you sure you want to permanently delete task{' '}
            <span className="font-mono font-bold text-slate-900">{task.taskNumber}</span> —{' '}
            <span className="font-semibold text-slate-900">"{task.title}"</span>?
          </p>
          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 p-2.5">
            This will remove the task along with its comments and timeline history. This action cannot be undone.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={deleteMutation.isPending}
              className="px-4 py-2 border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>Delete Task</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
