import { Plus, Sparkles } from 'lucide-react';
import type { ActivityEvent, Task, TaskStatus, User } from '../types.ts';
import {
  STATUS_OPTIONS,
  canEditTaskStatus,
  formatPriorityLabel,
  formatRelativeTime,
  formatShortDate,
  getPriorityTextColor,
  isOverdue,
} from '../utils/taskLabels.ts';

interface OverviewViewProps {
  tasks: Task[];
  users: User[];
  activities: ActivityEvent[];
  onlineUserIds: string[];
  currentUser: User;
  loading: boolean;
  onSelectTask: (task: Task) => void;
  onUpdateStatus: (task: Task, status: TaskStatus) => Promise<void>;
  onOpenNewTask: () => void;
  onSeedSampleTasks: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  tasks,
  users,
  activities,
  onlineUserIds,
  currentUser,
  loading,
  onSelectTask,
  onUpdateStatus,
  onOpenNewTask,
  onSeedSampleTasks,
  seeding,
}: OverviewViewProps) {
  const totalCount = tasks.length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const inReviewCount = tasks.filter((t) => t.status === 'in_review').length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const completionPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const activeTasks = tasks
    .filter((t) => t.status !== 'done')
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Workspace Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real-time snapshot across {users.length} {users.length === 1 ? 'member' : 'members'} and {totalCount} tracked {totalCount === 1 ? 'task' : 'tasks'}.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {totalCount === 0 && !loading && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedSampleTasks}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{seeding ? 'Loading...' : 'Load Sample Tasks'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewTask}
            className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {totalCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {completionPct}% completed
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="font-display text-2xl font-bold text-blue-600 dark:text-blue-400 mt-2 tabular-nums">
            {inProgressCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Active execution
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Review</p>
          <p className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
            {inReviewCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Awaiting verification
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed</p>
          <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
            {doneCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Verified & closed
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active Queue
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activeTasks.length} open
            </span>
          </div>

          {loading ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="px-5 py-3.5 animate-pulse flex items-center justify-between gap-4">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-24" />
                </div>
              ))}
            </div>
          ) : activeTasks.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-4">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No active tasks in the queue
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Create your first task or load starter tasks to explore CRUD workflows and live WebSocket updates.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap cursor-pointer"
                >
                  Create First Task
                </button>
                {totalCount === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={onSeedSampleTasks}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    {seeding ? 'Loading...' : 'Load Sample Tasks'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeTasks.map((task) => {
                const editableStatus = canEditTaskStatus(currentUser, task);
                const overdue = isOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="text-left min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {task.key}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                          {task.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <span className={getPriorityTextColor(task.priority)}>
                          {formatPriorityLabel(task.priority)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.assigneeName ?? 'Unassigned'}</span>
                        <span aria-hidden="true">·</span>
                        <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium tabular-nums' : 'tabular-nums'}>
                          {overdue ? `Overdue (${formatShortDate(task.dueDate)})` : formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </button>

                    <div className="shrink-0">
                      <select
                        aria-label={`Change status for ${task.key}`}
                        disabled={!editableStatus}
                        value={task.status}
                        onChange={(e) => onUpdateStatus(task, e.target.value as TaskStatus)}
                        className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Team Presence
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {onlineUserIds.length} online
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {users.map((member) => {
                const isOnline = onlineUserIds.includes(member.id);
                return (
                  <div key={member.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {member.name}
                        {member.id === currentUser.id ? ' (You)' : ''}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {member.title} · {member.role === 'admin' ? 'Admin' : 'Member'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        isOnline
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Live Activity
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {activities.length} events
              </span>
            </div>
            {activities.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
                Workspace events appear here in real time as tasks change.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {activities.slice(0, 10).map((item) => (
                  <div key={item.id} className="px-5 py-3 space-y-1">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                      {item.summary}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatRelativeTime(item.timestamp)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
