import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Edit3,
  Eye,
  MessageSquare,
  Paperclip,
  Plus,
  Trash2,
  RefreshCw
} from 'lucide-react';
import {
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  TaskItem,
  TaskStatus,
  formatShortDate,
  formatUserName,
  getRelativeDueLabel,
  getUserInitials,
  isTaskOverdue,
  resolveTaskDisplayAssignee
} from './types';
import { TaskPriorityBadge } from './TaskBadges';

interface TaskKanbanBoardProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onEditTask: (task: TaskItem) => void;
  onStatusTask: (task: TaskItem, nextStatus?: TaskStatus) => void;
  onDeleteTask: (task: TaskItem) => void;
  onDropStatusChange: (task: TaskItem, nextStatus: TaskStatus) => void;
  onQuickCreate?: () => void;
  updatingTaskId?: string | null;
  columnTotals?: Partial<Record<TaskStatus, number>>;
  isTruncated?: boolean;
}

export const TaskKanbanBoard: React.FC<TaskKanbanBoardProps> = ({
  tasks,
  onSelectTask,
  onEditTask,
  onStatusTask,
  onDeleteTask,
  onDropStatusChange,
  onQuickCreate,
  updatingTaskId = null,
  columnTotals,
  isTruncated = false
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const grouped: Record<TaskStatus, TaskItem[]> = {
    TODO: [],
    IN_PROGRESS: [],
    ON_HOLD: [],
    COMPLETED: [],
    CANCELLED: []
  };

  for (const task of tasks) {
    const col = grouped[task.status] ? task.status : 'TODO';
    grouped[col].push(task);
  }

  const handleDragStart = (e: React.DragEvent, task: TaskItem) => {
    if (updatingTaskId || task.canChangeStatus === false) {
      e.preventDefault();
      return;
    }
    setDraggingId(task.id);
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    if (updatingTaskId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== status) setDragOverCol(status);
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    if (updatingTaskId) return;
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (task && task.canChangeStatus !== false && task.status !== targetStatus) {
      onDropStatusChange(task, targetStatus);
    }
  };

  const handleDragEnd = () => {
    setDragOverCol(null);
    setDraggingId(null);
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid grid-cols-5 gap-2.5 min-w-[960px]">
        {TASK_STATUSES.map((status) => {
          const meta = TASK_STATUS_META[status];
          const colTasks = grouped[status];
          const isOver = dragOverCol === status;

          return (
            <div
              key={status}
              onDragOver={(e) => handleDragOver(e, status)}
              onDragLeave={(e) => {
                if (dragOverCol === status && !e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverCol(null);
                }
              }}
              onDrop={(e) => handleDrop(e, status)}
              className={`flex flex-col bg-slate-100/80 border border-t-2 min-h-[420px] transition-colors ${meta.borderTop} ${
                isOver ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'
              }`}
            >
              {/* Column Header */}
              <div className={`px-3 py-2.5 border-b border-slate-200 flex items-center justify-between ${meta.headerBg}`}>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 ${meta.dot}`} />
                  <h3 className={`text-[11px] font-bold uppercase tracking-wider ${meta.text}`}>
                    {meta.label}
                  </h3>
                </div>
                <span className="px-1.5 py-0.5 bg-white border border-slate-200 text-[10px] font-bold text-slate-700 font-mono">
                  {isTruncated && columnTotals?.[status] !== undefined
                    ? `${colTasks.length} / ${columnTotals[status]}`
                    : colTasks.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-2 space-y-2 flex-1">
                {colTasks.length === 0 ? (
                  <div className="h-28 border border-dashed border-slate-300 bg-white/50 flex flex-col items-center justify-center text-[11px] text-slate-400 px-3 text-center">
                    <span>Drop tasks here</span>
                    {status === 'TODO' && onQuickCreate && (
                      <button
                        type="button"
                        onClick={onQuickCreate}
                        className="mt-2 inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-semibold"
                      >
                        <Plus className="w-3 h-3" /> Add task
                      </button>
                    )}
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    const dueLabel = getRelativeDueLabel(task);
                    const pMeta = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                    const commentCount = task._count?.comments ?? task.comments?.length ?? 0;
                    const attachmentCount = task._count?.attachments ?? task.attachments?.length ?? 0;
                    const isUpdating = updatingTaskId === task.id;
                    const hasUnknownStatus = !TASK_STATUSES.includes(task.status);
                    const canChangeStatus = task.canChangeStatus !== false;
                    const canEdit = task.canEdit !== false;
                    const canDelete = task.canDelete !== false;

                    return (
                      <div
                        key={task.id}
                        draggable={!updatingTaskId && canChangeStatus}
                        onDragStart={(e) => handleDragStart(e, task)}
                        onDragEnd={handleDragEnd}
                        className={`bg-white border border-slate-200 border-l-4 ${pMeta.borderLeft} p-3 shadow-sm hover:border-slate-300 hover:shadow transition-all ${
                          isUpdating
                            ? 'opacity-50 pointer-events-none'
                            : canChangeStatus
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-default'
                        } ${draggingId === task.id ? 'opacity-50' : ''}`}
                      >
                        {hasUnknownStatus && (
                          <div className="mb-1.5 px-1.5 py-0.5 bg-amber-50 border border-amber-200 text-[9px] font-bold text-amber-800 uppercase">
                            Unknown status: {String(task.status)}
                          </div>
                        )}
                        {/* Top row: task # and priority */}
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectTask(task)}
                            className="font-mono text-[10px] font-bold text-slate-500 hover:text-blue-600"
                          >
                            {task.taskNumber}
                          </button>
                          <TaskPriorityBadge priority={task.priority} compact />
                        </div>

                        {/* Title */}
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="text-left block w-full text-xs font-bold text-slate-900 hover:text-blue-700 leading-snug line-clamp-2 mb-1"
                        >
                          {task.title}
                        </button>

                        {/* Client / Project Context Badges */}
                        {(task.source === 'CLIENT' || task.project || task.milestone) && (
                          <div className="flex flex-wrap items-center gap-1 mb-1.5">
                            {task.source === 'CLIENT' && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-teal-50 text-teal-800 border border-teal-200 truncate max-w-full">
                                {task.client?.companyName || 'Client Request'}
                              </span>
                            )}
                            {task.project && (
                              <span className="px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 truncate max-w-full">
                                {task.project.code}
                              </span>
                            )}
                            {task.milestone && (
                              <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 truncate max-w-full">
                                {task.milestone.title}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Description preview */}
                        {task.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-2">
                            {task.description}
                          </p>
                        )}

                        {/* Due date / overdue */}
                        {task.dueDate && (
                          <div
                            className={`flex items-center gap-1.5 text-[10px] font-semibold px-2 py-1 border mb-2 ${
                              overdue
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            {overdue ? (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            ) : (
                              <Calendar className="w-3 h-3 shrink-0 text-slate-400" />
                            )}
                            <span className="truncate">
                              {formatShortDate(task.dueDate)}
                              {dueLabel ? ` · ${dueLabel}` : ''}
                            </span>
                          </div>
                        )}

                        {/* Footer: Assignee & comments row + dedicated action bar */}
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            {(() => {
                              const displayAssignee = resolveTaskDisplayAssignee(task);
                              return (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div
                                    className="w-5 h-5 bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center shrink-0"
                                    title={formatUserName(displayAssignee)}
                                  >
                                    {getUserInitials(displayAssignee)}
                                  </div>
                                  <span className="text-[11px] font-medium text-slate-700 truncate">
                                    {formatUserName(displayAssignee)}
                                  </span>
                                </div>
                              );
                            })()}

                            <div className="flex items-center gap-2 shrink-0">
                              {attachmentCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 font-medium"
                                  title={`${attachmentCount} document(s)`}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {attachmentCount}
                                </span>
                              )}
                              {commentCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] text-slate-500"
                                  title={`${commentCount} comment(s)`}
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  {commentCount}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-0.5 pt-1 border-t border-slate-50">
                            <button
                              type="button"
                              onClick={() => onSelectTask(task)}
                              className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                              title="View Details"
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                            {canChangeStatus && (
                              <button
                                type="button"
                                onClick={() => onStatusTask(task)}
                                className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"
                                title="Change Status"
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditTask(task)}
                                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                title="Edit Task"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteTask(task)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Task"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
