import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Clock,
  CheckCircle2,
  Edit3,
  Trash2,
  MessageSquare,
  Send,
  Activity,
  AlertTriangle,
  Loader2,
  UserCheck,
  User,
  FileText,
  Paperclip,
  RefreshCw,
  AlertCircle,
  Hash
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AttachmentList, AttachmentUploader } from '../../components/common/AttachmentUploader';
import {
  SelectedAttachmentFile,
  buildMultipartFormData,
  validateSelectedFiles
} from '../../utils/fileUpload';
import {
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskActivity,
  TaskClientRef,
  TaskComment,
  TaskItem,
  TaskStatus,
  TaskUserRef,
  formatDateTime,
  formatShortDate,
  formatUserName,
  getApiErrorMessage,
  getRelativeDueLabel,
  getUserInitials,
  isTaskAssignedToClient,
  isTaskOverdue,
  resolveTaskDisplayAssignee
} from './types';
import { TaskPriorityBadge, TaskStatusBadge, TaskUserChip } from './TaskBadges';
import { CreateEditTaskModal } from './CreateEditTaskModal';
import { TaskStatusModal } from './TaskStatusModal';
import { DeleteTaskModal } from './DeleteTaskModal';

interface TaskDetailProps {
  taskId: string;
  onBack: () => void;
  assignableUsers: TaskUserRef[];
  clients?: TaskClientRef[];
  clientProjects?: Array<{ id: string; code: string; name: string; clientId?: string }>;
  currentUserId?: string;
  isClientPortal?: boolean;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
}

export const TaskDetail: React.FC<TaskDetailProps> = ({
  taskId,
  onBack,
  assignableUsers,
  clients = [],
  clientProjects = [],
  currentUserId,
  isClientPortal = false,
  onNotify
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const docUploadRef = useRef<HTMLInputElement>(null);
  const [activePanel, setActivePanel] = useState<'comments' | 'timeline'>('comments');
  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [commentFiles, setCommentFiles] = useState<SelectedAttachmentFile[]>([]);
  const [deletingAttId, setDeletingAttId] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<TaskStatus | undefined>(undefined);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const {
    data: task,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery<TaskItem>({
    queryKey: ['taskDetail', taskId],
    retry: (failureCount, err: any) => {
      const status = err?.response?.status;
      if (status === 401 || status === 403 || status === 404) return false;
      return failureCount < 1;
    },
    queryFn: async () => {
      const res = await api.get(`/tasks/${taskId}`);
      return res.data?.data as TaskItem;
    }
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({
      text,
      isInternal,
      attachments
    }: {
      text: string;
      isInternal: boolean;
      attachments: SelectedAttachmentFile[];
    }) => {
      const fields = {
        comment: text,
        ...(isClientPortal ? {} : { isInternal })
      };
      const body =
        attachments.length > 0 ? buildMultipartFormData(fields, attachments) : fields;
      const res = await api.post(`/tasks/${taskId}/comments`, body);
      return res.data;
    },
    onSuccess: () => {
      setCommentText('');
      setIsInternalComment(false);
      setCommentFiles([]);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projectDetail'] });
      queryClient.invalidateQueries({ queryKey: ['clientProjectDetail'] });
      onNotify?.('Comment added to task', 'success');
    },
    onError: (err: any) => {
      onNotify?.(getApiErrorMessage(err, 'Failed to add comment'), 'error');
    }
  });

  const uploadDocsMutation = useMutation({
    mutationFn: async (attachments: SelectedAttachmentFile[]) => {
      const body = buildMultipartFormData({}, attachments);
      const res = await api.post(`/tasks/${taskId}/attachments`, body);
      return res.data;
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projectDetail'] });
      onNotify?.('Document(s) uploaded', 'success');
    },
    onError: (err: any) => {
      onNotify?.(getApiErrorMessage(err, 'Failed to upload documents'), 'error');
    }
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (attachmentId: string) => {
      setDeletingAttId(attachmentId);
      await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
    },
    onSuccess: () => {
      setDeletingAttId(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      onNotify?.('Document removed', 'success');
    },
    onError: (err: any) => {
      setDeletingAttId(null);
      onNotify?.(getApiErrorMessage(err, 'Failed to delete document'), 'error');
    }
  });

  const handleTaskDocSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    try {
      const parsed = validateSelectedFiles(picked, 0, 5);
      uploadDocsMutation.mutate(parsed);
    } catch (err: any) {
      onNotify?.(err?.message || 'Unable to read selected files', 'error');
    } finally {
      if (docUploadRef.current) docUploadRef.current.value = '';
    }
  };

  const cancelTaskMutation = useMutation({
    mutationFn: async () => api.patch(`/tasks/${taskId}/status`, { status: 'CANCELLED', comment: 'Cancelled by client' }),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
      queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
      onNotify?.('Task cancelled', 'success');
    },
    onError: (err: any) => {
      onNotify?.(getApiErrorMessage(err, 'Failed to cancel task'), 'error');
    }
  });

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed && commentFiles.length === 0) return;
    addCommentMutation.mutate({
      text: trimmed,
      isInternal: isInternalComment,
      attachments: commentFiles
    });
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 p-16 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading task details...</p>
      </div>
    );
  }

  if (isError || !task) {
    return (
      <div className="bg-white border border-slate-200 p-12 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="text-sm font-bold text-slate-900">Unable to load task</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {getApiErrorMessage(error, 'This task may have been deleted or you do not have access to view it.')}
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Tasks
        </button>
      </div>
    );
  }

  const overdue = isTaskOverdue(task);
  const dueLabel = getRelativeDueLabel(task);
  const comments: TaskComment[] = Array.isArray(task.comments) ? task.comments : [];
  const totalCommentsCount = Math.max(comments.length, task._count?.comments ?? 0);
  const isCompletedWithTimestamp = task.status === 'COMPLETED' && Boolean(task.completedAt);
  const rawTimeline: TaskActivity[] =
    (Array.isArray(task.activities) && task.activities) ||
    (Array.isArray(task.timeline) && task.timeline) ||
    (Array.isArray(task.history) && task.history) ||
    (Array.isArray(task.logs) && task.logs) ||
    [];

  const toSafeTimestamp = (iso?: string | null) => {
    if (!iso) return 0;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  };

  // Build fallback timeline events if API doesn't expose a separate timeline array
  const timelineItems: TaskActivity[] =
    rawTimeline.length > 0
      ? rawTimeline
      : [
          ...(isCompletedWithTimestamp
            ? [
                {
                  id: 'synth-completed',
                  action: 'COMPLETED',
                  description: 'Task marked as completed',
                  createdAt: task.completedAt as string,
                  user: null
                }
              ]
            : []),
          ...comments.map((c) => ({
            id: `synth-c-${c.id}`,
            action: 'COMMENT_ADDED',
            description: c.comment || c.body || '',
            createdAt: c.createdAt,
            user: c.user || c.author || c.createdBy || null
          })),
          ...(task.createdAt
            ? [
                {
                  id: 'synth-created',
                  action: 'CREATED',
                  description: `Task ${task.taskNumber} created`,
                  createdAt: task.createdAt,
                  user: task.createdBy || null
                }
              ]
            : [])
        ].sort((a, b) => toSafeTimestamp(b.createdAt) - toSafeTimestamp(a.createdAt));

  const openStatusModal = (next?: TaskStatus) => {
    setPendingStatus(next);
    setStatusModalOpen(true);
  };

  const canChangeStatus = task.canChangeStatus !== false;
  const canEdit = task.canEdit !== false;
  const canDelete = task.canDelete !== false;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="bg-white border border-slate-200 px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            onClick={onBack}
            className="mt-0.5 p-2 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors shrink-0"
            title="Back to Tasks"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-900 text-white font-mono text-[11px] font-semibold">
                <Hash className="w-3 h-3 text-slate-400" />
                {task.taskNumber}
              </span>
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
              {task.source === 'CLIENT' && (
                <span className="inline-flex items-center px-2 py-0.5 bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-bold uppercase">
                  Client Request{task.client?.companyName ? ` • ${task.client.companyName}` : ''}
                </span>
              )}
              {task.project && (
                <span className="inline-flex items-center px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-mono font-semibold">
                  {task.project.code}: {task.project.name}
                </span>
              )}
              {task.milestone && (
                <span className="inline-flex items-center px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                  Milestone: {task.milestone.title}
                </span>
              )}
              {overdue && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wide">
                  <AlertTriangle className="w-3 h-3" />
                  {dueLabel || 'Overdue'}
                </span>
              )}
              {!overdue && dueLabel && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-semibold">
                  <Clock className="w-3 h-3" />
                  {dueLabel}
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug break-words">
              {task.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canChangeStatus && task.status !== 'COMPLETED' && (
            <button
              onClick={() => openStatusModal('COMPLETED')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Complete
            </button>
          )}
          {canChangeStatus && (
            <button
              onClick={() => openStatusModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
              Update Status
            </button>
          )}
          {canEdit && (
            <button
              onClick={() => setEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-600" />
              Edit
            </button>
          )}
          {isClientPortal && task.canCancel && task.status === 'TODO' && (
            <button
              onClick={() => {
                if (confirm('Cancel this pending task request?')) {
                  cancelTaskMutation.mutate();
                }
              }}
              disabled={cancelTaskMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors"
            >
              Cancel Request
            </button>
          )}
          {canDelete && (
            <button
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Quick Status Strip */}
      <div className="bg-white border border-slate-200 p-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 shrink-0">
            Status Stage
          </span>
          <div className="flex items-center gap-1 flex-1 min-w-max">
            {TASK_STATUSES.map((s) => {
              const meta = TASK_STATUS_META[s];
              const isCurrent = task.status === s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={isCurrent || !canChangeStatus}
                  onClick={() => {
                    if (!isCurrent && canChangeStatus) openStatusModal(s);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold uppercase tracking-wide border transition-colors ${
                    isCurrent
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm cursor-default'
                      : !canChangeStatus
                        ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 ${isCurrent ? 'bg-white' : meta.dot}`} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Description, Remarks, Comments & Timeline */}
        <div className="lg:col-span-2 space-y-5">
          {/* Description & Remarks */}
          <div className="bg-white border border-slate-200">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Task Brief & Remarks
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Description
                </p>
                {task.description ? (
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {task.description}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">No description provided.</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Remarks
                </p>
                {task.remarks ? (
                  <div className="p-3 bg-amber-50/60 border border-amber-200 border-l-4 border-l-amber-500 text-xs text-slate-800 whitespace-pre-line">
                    {task.remarks}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No remarks added.</p>
                )}
              </div>

              {/* Task Documents */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Paperclip className="w-3 h-3 text-blue-600" />
                    <span>
                      Task Documents ({(task.attachments || []).filter((a) => !a.commentId).length})
                    </span>
                  </p>
                  {task.canEdit !== false && (
                    <>
                      <input
                        ref={docUploadRef}
                        type="file"
                        multiple
                        onChange={handleTaskDocSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadDocsMutation.isPending}
                        onClick={() => docUploadRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold"
                      >
                        {uploadDocsMutation.isPending ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Paperclip className="w-3 h-3 text-blue-600" />
                        )}
                        <span>Upload Documents</span>
                      </button>
                    </>
                  )}
                </div>
                {(task.attachments || []).filter((a) => !a.commentId).length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No documents uploaded on this task.</p>
                ) : (
                  <AttachmentList
                    attachments={(task.attachments || []).filter((a) => !a.commentId)}
                    getDownloadUrl={(att) => `/tasks/${taskId}/attachments/${att.id}`}
                    canDelete={(att) =>
                      task.canEdit !== false && (!isClientPortal || att.uploadedById === user?.id)
                    }
                    onDelete={(att) => deleteDocMutation.mutate(att.id)}
                    deletingId={deletingAttId}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Comments & Activity Timeline Panel */}
          <div className="bg-white border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50 flex items-center">
              <button
                type="button"
                onClick={() => setActivePanel('comments')}
                className={`flex items-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  activePanel === 'comments'
                    ? 'border-blue-600 text-blue-700 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Comments</span>
                <span className="px-1.5 py-0.5 text-[10px] bg-slate-200 text-slate-700">
                  {totalCommentsCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActivePanel('timeline')}
                className={`flex items-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  activePanel === 'timeline'
                    ? 'border-blue-600 text-blue-700 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Timeline</span>
                <span className="px-1.5 py-0.5 text-[10px] bg-slate-200 text-slate-700">
                  {timelineItems.length}
                </span>
              </button>
            </div>

            {activePanel === 'comments' ? (
              <div className="p-5 space-y-4">
                {/* Add Comment Composer */}
                <form onSubmit={handleCommentSubmit} className="space-y-2.5">
                  <textarea
                    rows={3}
                    maxLength={2000}
                    disabled={addCommentMutation.isPending}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        (e.ctrlKey || e.metaKey) &&
                        e.key === 'Enter' &&
                        (commentText.trim() || commentFiles.length > 0) &&
                        !addCommentMutation.isPending
                      ) {
                        e.preventDefault();
                        addCommentMutation.mutate({
                          text: commentText.trim(),
                          isInternal: isInternalComment,
                          attachments: commentFiles
                        });
                      }
                    }}
                    placeholder="Write an update or follow-up comment... (Ctrl+Enter to post)"
                    className="w-full px-3 py-2.5 border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 resize-none disabled:bg-slate-50 disabled:opacity-60"
                  />
                  <AttachmentUploader
                    compact
                    label="Attach Documents to Comment"
                    files={commentFiles}
                    onChange={setCommentFiles}
                    disabled={addCommentMutation.isPending}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                      <span className="text-[11px] text-slate-400">
                        Comments are visible to everyone who can view this task.
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={
                        (!commentText.trim() && commentFiles.length === 0) ||
                        addCommentMutation.isPending
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {addCommentMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Post Comment</span>
                    </button>
                  </div>
                </form>

                {/* Comments List */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  {comments.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 bg-slate-50/50">
                      No comments yet. Add the first progress note above.
                    </div>
                  ) : (
                    comments.map((c) => {
                      const author = c.user || c.author || c.createdBy;
                      return (
                        <div
                          key={c.id}
                          className="flex gap-3 p-3.5 border border-slate-200 bg-slate-50/40"
                        >
                          <div className="w-7 h-7 bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {getUserInitials(author)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {formatUserName(author, 'Team Member')}
                                </span>
                                {c.isInternal && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                                    Internal Note
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {formatDateTime(c.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {c.comment || c.body}
                            </p>
                            {Array.isArray(c.attachments) && c.attachments.length > 0 && (
                              <div className="mt-2">
                                <AttachmentList
                                  compact
                                  attachments={c.attachments}
                                  getDownloadUrl={(att) => `/tasks/${taskId}/attachments/${att.id}`}
                                  canDelete={(att) =>
                                    task.canEdit !== false &&
                                    (!isClientPortal || att.uploadedById === user?.id)
                                  }
                                  onDelete={(att) => deleteDocMutation.mutate(att.id)}
                                  deletingId={deletingAttId}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5">
                {timelineItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 bg-slate-50/50">
                    No activity recorded yet.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-4 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                    {timelineItems.map((item, idx) => {
                      const actor = item.user || item.actor || item.performedBy || item.createdBy;
                      const label = (item.action || item.type || 'UPDATE').replace(/_/g, ' ');
                      const text =
                        item.description ||
                        item.message ||
                        item.details ||
                        '';
                      return (
                        <div key={item.id || idx} className="relative">
                          <div className="absolute -left-6 top-1 w-[19px] h-[19px] bg-white border-2 border-blue-600 flex items-center justify-center">
                            <div className="w-1.5 h-1.5 bg-blue-600" />
                          </div>
                          <div className="p-3 border border-slate-200 bg-slate-50/50">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200">
                                  {label}
                                </span>
                                <span className="text-xs font-semibold text-slate-800">
                                  {formatUserName(actor, 'System')}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {formatDateTime(item.createdAt)}
                              </span>
                            </div>
                            {text && (
                              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">
                                {text}
                              </p>
                            )}
                            {item.oldStatus && item.newStatus && (
                              <div className="mt-2 flex items-center gap-2 text-[10px] font-semibold">
                                <span className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-600">
                                  {item.oldStatus.replace(/_/g, ' ')}
                                </span>
                                <span className="text-slate-400">→</span>
                                <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700">
                                  {item.newStatus.replace(/_/g, ' ')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Metadata Sidebar */}
        <div className="space-y-5">
          {/* People */}
          <div className="bg-white border border-slate-200">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Ownership
              </h3>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Assigned To
                  {isTaskAssignedToClient(task) ? ' (Client)' : ''}
                </p>
                {(() => {
                  const displayAssignee = resolveTaskDisplayAssignee(task);
                  return (
                    <>
                      <TaskUserChip user={displayAssignee} size="md" tone="blue" />
                      {displayAssignee?.email && (
                        <p className="text-[11px] text-slate-400 mt-1 pl-9 truncate">
                          {displayAssignee.email}
                        </p>
                      )}
                      {!isClientPortal && isTaskAssignedToClient(task) && task.assignedTo && (
                        <p className="text-[11px] text-slate-500 mt-1.5 pl-9">
                          Coordinator: <strong className="text-slate-700">{formatUserName(task.assignedTo)}</strong>
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                  <User className="w-3 h-3" /> Created By
                </p>
                <TaskUserChip user={task.createdBy} fallback="Unknown" size="md" tone="slate" />
                {task.createdBy?.email && (
                  <p className="text-[11px] text-slate-400 mt-1 pl-9 truncate">
                    {task.createdBy.email}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Schedule & Dates */}
          <div className="bg-white border border-slate-200">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Schedule & Tracking
              </h3>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Task Date
                </span>
                <span className="font-semibold text-slate-800">
                  {formatShortDate(task.taskDate)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Due Date
                </span>
                <span className={`font-semibold ${overdue ? 'text-rose-700' : 'text-slate-800'}`}>
                  {task.dueDate ? formatDateTime(task.dueDate) : '—'}
                </span>
              </div>

              {isCompletedWithTimestamp && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-emerald-700 flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed At
                  </span>
                  <span className="font-semibold text-emerald-700">
                    {formatDateTime(task.completedAt)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-500">
                <div className="flex items-center justify-between">
                  <span>Created</span>
                  <span className="font-mono">{formatDateTime(task.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Last Updated</span>
                  <span className="font-mono">{formatDateTime(task.updatedAt)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateEditTaskModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editingTask={task}
        assignableUsers={assignableUsers}
        clients={clients}
        clientProjects={clientProjects}
        currentUserId={currentUserId}
        isClientPortal={isClientPortal}
        onSuccess={() => {
          onNotify?.('Task updated successfully', 'success');
        }}
      />

      <TaskStatusModal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        task={task}
        initialStatus={pendingStatus}
        onSuccess={(s, statusChanged = true) => {
          onNotify?.(
            statusChanged
              ? `Status updated to ${TASK_STATUS_META[s].label}`
              : 'Comment added to task',
            'success'
          );
        }}
      />

      <DeleteTaskModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        task={task}
        onDeleted={() => {
          onNotify?.(`Task ${task.taskNumber} deleted`, 'success');
          onBack();
        }}
      />
    </div>
  );
};
