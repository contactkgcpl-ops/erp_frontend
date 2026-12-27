import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Send,
  Loader2,
  MessageSquare,
  Paperclip,
  ExternalLink,
  Calendar,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  SelectedAttachmentFile,
  buildMultipartFormData,
  validateSelectedFiles
} from '../../utils/fileUpload';
import { AttachmentList, AttachmentUploader } from '../common/AttachmentUploader';
import {
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskComment,
  TaskItem,
  TaskStatus,
  formatDateTime,
  formatShortDate,
  formatUserName,
  getApiErrorMessage,
  resolveTaskDisplayAssignee
} from '../../modules/tasks/types';
import { TaskPriorityBadge, TaskStatusBadge } from '../../modules/tasks/TaskBadges';

interface InlineProjectTaskPanelProps {
  taskId: string;
  isClientPortal?: boolean;
  onClose?: () => void;
  onOpenFullPage?: (taskId: string) => void;
  onUpdated?: () => void;
}

export const InlineProjectTaskPanel: React.FC<InlineProjectTaskPanelProps> = ({
  taskId,
  isClientPortal = false,
  onClose,
  onOpenFullPage,
  onUpdated
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [commentFiles, setCommentFiles] = useState<SelectedAttachmentFile[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingAttId, setDeletingAttId] = useState<string | null>(null);

  const {
    data: task,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery<TaskItem>({
    queryKey: ['taskDetail', taskId],
    queryFn: async () => {
      const res = await api.get(`/tasks/${taskId}`);
      return res.data?.data as TaskItem;
    }
  });

  const invalidateAll = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
    queryClient.invalidateQueries({ queryKey: ['projectDetail'] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['clientProjectDetail'] });
    queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
    onUpdated?.();
  };

  const statusMutation = useMutation({
    mutationFn: async (status: TaskStatus) => {
      const res = await api.patch(`/tasks/${taskId}/status`, {
        status,
        ...(isClientPortal && status === 'CANCELLED' ? { comment: 'Cancelled by client' } : {})
      });
      return res.data?.data;
    },
    onSuccess: () => {
      setActionError(null);
      invalidateAll();
    },
    onError: (err: any) => {
      setActionError(getApiErrorMessage(err, 'Unable to update task status.'));
    }
  });

  const addCommentMutation = useMutation({
    mutationFn: async () => {
      const fields = {
        comment: commentText.trim(),
        ...(isClientPortal ? {} : { isInternal: isInternalComment })
      };
      const body =
        commentFiles.length > 0 ? buildMultipartFormData(fields, commentFiles) : fields;
      const res = await api.post(`/tasks/${taskId}/comments`, body);
      return res.data?.data;
    },
    onSuccess: () => {
      setActionError(null);
      setCommentText('');
      setIsInternalComment(false);
      setCommentFiles([]);
      invalidateAll();
    },
    onError: (err: any) => {
      setActionError(getApiErrorMessage(err, 'Failed to post comment.'));
    }
  });

  const uploadTaskDocsMutation = useMutation({
    mutationFn: async (attachments: SelectedAttachmentFile[]) => {
      const body = buildMultipartFormData({}, attachments);
      const res = await api.post(`/tasks/${taskId}/attachments`, body);
      return res.data?.data;
    },
    onSuccess: () => {
      setActionError(null);
      invalidateAll();
    },
    onError: (err: any) => {
      setActionError(getApiErrorMessage(err, 'Failed to upload document(s).'));
    }
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: async (attachmentId: string) => {
      setDeletingAttId(attachmentId);
      await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
    },
    onSuccess: () => {
      setActionError(null);
      setDeletingAttId(null);
      invalidateAll();
    },
    onError: (err: any) => {
      setDeletingAttId(null);
      setActionError(getApiErrorMessage(err, 'Failed to remove document.'));
    }
  });

  const handleTaskFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    setActionError(null);
    try {
      const parsed = validateSelectedFiles(picked, 0, 5);
      uploadTaskDocsMutation.mutate(parsed);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to read selected files.');
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  if (isLoading) {
    return (
      <div className="border border-blue-200 bg-blue-50/30 p-4 text-xs flex items-center gap-2 text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        <span>Loading task details, documents & comments...</span>
      </div>
    );
  }

  if (isError || !task) {
    return (
      <div className="border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center justify-between">
        <span>{getApiErrorMessage(error, 'Failed to load task details.')}</span>
        {onClose && (
          <button onClick={onClose} className="text-rose-700 hover:underline font-semibold">
            Close
          </button>
        )}
      </div>
    );
  }

  const allAttachments = Array.isArray(task.attachments) ? task.attachments : [];
  const taskLevelAttachments = allAttachments.filter((a) => !a.commentId);
  const comments: TaskComment[] = (Array.isArray(task.comments) ? task.comments : []).filter(
    (c) => !c.action || c.action === 'COMMENT'
  );
  const canEdit = task.canEdit !== false;
  const canChangeStatus = task.canChangeStatus !== false;
  const canCancel = task.canCancel === true;

  return (
    <div className="border border-blue-300 bg-slate-50/70 p-4 space-y-3 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-blue-100 text-blue-800 border border-blue-200">
              {task.taskNumber}
            </span>
            <TaskPriorityBadge priority={task.priority} compact />
            <TaskStatusBadge status={task.status} compact />
            {task.source === 'CLIENT' && (
              <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-teal-50 text-teal-800 border border-teal-200">
                Client Request
              </span>
            )}
            {task.milestone && (
              <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Milestone: {task.milestone.title}
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-slate-900">{task.title}</h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
            <span className="inline-flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-slate-400" />
              Assigned: <strong className="text-slate-700">{formatUserName(resolveTaskDisplayAssignee(task))}</strong>
            </span>
            {task.dueDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Due: {formatShortDate(task.dueDate)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenFullPage && (
            <button
              type="button"
              onClick={() => onOpenFullPage(task.id)}
              className="px-2 py-1 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Full Page</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 border border-slate-200 bg-white hover:bg-slate-100 text-slate-500"
              title="Close Task Panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {task.description && (
        <p className="text-slate-700 bg-white border border-slate-200 p-2.5 whitespace-pre-line">
          {task.description}
        </p>
      )}

      {/* Quick Status Update */}
      {!isClientPortal && canChangeStatus && (
        <div className="bg-white border border-slate-200 p-2.5 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Quick Update Status
          </p>
          <div className="flex flex-wrap gap-1.5">
            {TASK_STATUSES.map((s) => {
              const meta = TASK_STATUS_META[s];
              const active = task.status === s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={active || statusMutation.isPending}
                  onClick={() => statusMutation.mutate(s)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase border inline-flex items-center gap-1 transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  } disabled:opacity-70`}
                >
                  {active && <CheckCircle2 className="w-3 h-3" />}
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isClientPortal && canCancel && task.status === 'TODO' && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            disabled={statusMutation.isPending}
            onClick={() => statusMutation.mutate('CANCELLED')}
            className="px-2.5 py-1 border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <Ban className="w-3 h-3" />
            <span>Cancel My Request</span>
          </button>
        </div>
      )}

      {/* Task Documents */}
      <div className="bg-white border border-slate-200 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
            <Paperclip className="w-3 h-3 text-blue-600" />
            <span>Task Documents ({taskLevelAttachments.length})</span>
          </span>
          {canEdit && (
            <>
              <input
                ref={uploadInputRef}
                type="file"
                multiple
                onChange={handleTaskFilePick}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadTaskDocsMutation.isPending}
                onClick={() => uploadInputRef.current?.click()}
                className="px-2 py-0.5 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
              >
                {uploadTaskDocsMutation.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Paperclip className="w-3 h-3 text-blue-600" />
                )}
                <span>Upload Docs</span>
              </button>
            </>
          )}
        </div>
        {taskLevelAttachments.length === 0 ? (
          <p className="text-[11px] text-slate-400 italic">No task documents attached.</p>
        ) : (
          <AttachmentList
            compact
            attachments={taskLevelAttachments}
            getDownloadUrl={(att) => `/tasks/${taskId}/attachments/${att.id}`}
            canDelete={(att) => canEdit && (!isClientPortal || att.uploadedById === user?.id)}
            onDelete={(att) => deleteAttachmentMutation.mutate(att.id)}
            deletingId={deletingAttId}
          />
        )}
      </div>

      {/* Inline Comments + Comment Attachment Composer */}
      <div className="bg-white border border-slate-200 p-3 space-y-3">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
          <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
          <span>Comments &amp; Discussion ({comments.length})</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!commentText.trim() && commentFiles.length === 0) return;
            addCommentMutation.mutate();
          }}
          className="space-y-2"
        >
          <textarea
            rows={2}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a comment or reply right inside this project..."
            className="w-full p-2 border border-slate-200 bg-slate-50/50 focus:bg-white text-xs focus:outline-none focus:border-blue-600 resize-none"
          />

          <AttachmentUploader
            compact
            label="Attach File to Comment"
            files={commentFiles}
            onChange={setCommentFiles}
            disabled={addCommentMutation.isPending}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {!isClientPortal && (task.clientId || task.isClientVisible) ? (
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInternalComment}
                  onChange={(e) => setIsInternalComment(e.target.checked)}
                  className="rounded-none border-slate-300 text-amber-600"
                />
                <span>Internal Note (Hidden from Client)</span>
              </label>
            ) : (
              <span className="text-[10px] text-slate-400">
                Visible to project participants
              </span>
            )}
            <button
              type="submit"
              disabled={
                (!commentText.trim() && commentFiles.length === 0) ||
                addCommentMutation.isPending
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold disabled:opacity-50"
            >
              {addCommentMutation.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Send className="w-3 h-3" />
              )}
              <span>Post Comment</span>
            </button>
          </div>
        </form>

        <div className="space-y-2 max-h-60 overflow-y-auto pt-1 border-t border-slate-100">
          {comments.length === 0 ? (
            <p className="text-[11px] text-slate-400 text-center py-3">
              No comments yet on this task.
            </p>
          ) : (
            comments.map((c) => {
              const author = c.user || c.author || c.createdBy;
              return (
                <div key={c.id} className="p-2.5 border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-800 text-[11px]">
                        {formatUserName(author, 'Member')}
                      </span>
                      {c.isInternal && (
                        <span className="px-1 py-0.5 text-[9px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                          Internal
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {formatDateTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-700 whitespace-pre-line">{c.comment || c.body}</p>
                  {Array.isArray(c.attachments) && c.attachments.length > 0 && (
                    <AttachmentList
                      compact
                      attachments={c.attachments}
                      getDownloadUrl={(att) => `/tasks/${taskId}/attachments/${att.id}`}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
