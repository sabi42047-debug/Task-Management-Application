import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Task, TaskStatus, User } from '../types.ts';
import {
  STATUS_OPTIONS,
  canEditTaskStatus,
  formatPriorityLabel,
  formatShortDate,
  getPriorityTextColor,
  isOverdue,
} from '../utils/taskLabels.ts';

interface KanbanBoardViewProps {
  tasks: Task[];
  currentUser: User;
  onSelectTask: (task: Task) => void;
  onUpdateStatus: (task: Task, status: TaskStatus) => Promise<void>;
  onOpenNewTask: () => void;
}

export function KanbanBoardView({
  tasks,
  currentUser,
  onSelectTask,
  onUpdateStatus,
  onOpenNewTask,
}: KanbanBoardViewProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const handleDrop = async (targetStatus: TaskStatus) => {
    setDragOverColumn(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    if (!canEditTaskStatus(currentUser, task)) return;
    await onUpdateStatus(task, targetStatus);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Kanban Board
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Drag cards between columns or use step buttons to synchronize workflow state across connected clients.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewTask}
          className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shrink-0 inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Task</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {STATUS_OPTIONS.map((column, columnIndex) => {
          const columnTasks = tasks.filter((t) => t.status === column.value);
          const isDropActive = dragOverColumn === column.value;

          return (
            <div
              key={column.value}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverColumn(column.value);
              }}
              onDragLeave={() => setDragOverColumn((prev) => (prev === column.value ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                void handleDrop(column.value);
              }}
              className={`rounded-xl border transition-colors p-4 space-y-3 min-h-[260px] ${
                isDropActive
                  ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {column.label}
                </h2>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {columnTasks.length}
                </span>
              </div>

              {columnTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No tasks in {column.label}
                </div>
              ) : (
                <div className="space-y-3">
                  {columnTasks.map((task) => {
                    const editable = canEditTaskStatus(currentUser, task);
                    const overdue = isOverdue(task);
                    const prevStatus = columnIndex > 0 ? STATUS_OPTIONS[columnIndex - 1] : null;
                    const nextStatus =
                      columnIndex < STATUS_OPTIONS.length - 1
                        ? STATUS_OPTIONS[columnIndex + 1]
                        : null;

                    return (
                      <article
                        key={task.id}
                        draggable={editable}
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2.5 transition-colors ${
                          editable ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${draggedTaskId === task.id ? 'opacity-50' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="w-full text-left space-y-1.5 cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">{task.key}</span>
                            <span className={getPriorityTextColor(task.priority)}>
                              {formatPriorityLabel(task.priority)}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-snug">
                            {task.title}
                          </h3>
                        </button>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.assigneeName ?? 'Unassigned'}</span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium tabular-nums' : 'tabular-nums'}>
                                {formatShortDate(task.dueDate)}
                              </span>
                            </>
                          )}
                        </div>

                        {editable && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            {prevStatus ? (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(task, prevStatus.value)}
                                className="min-h-[36px] sm:min-h-[28px] px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                title={`Move to ${prevStatus.label}`}
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>{prevStatus.label}</span>
                              </button>
                            ) : (
                              <span />
                            )}
                            {nextStatus && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(task, nextStatus.value)}
                                className="min-h-[36px] sm:min-h-[28px] px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 inline-flex items-center gap-1 whitespace-nowrap ml-auto cursor-pointer"
                                title={`Move to ${nextStatus.label}`}
                              >
                                <span>{nextStatus.label}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
