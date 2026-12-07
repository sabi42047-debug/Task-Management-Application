import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { Task, TaskPriority, TaskStatus, User } from '../types.ts';
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  canEditTaskStatus,
  formatPriorityLabel,
  formatShortDate,
  formatStatusLabel,
  getPriorityTextColor,
  getStatusTextColor,
  isOverdue,
} from '../utils/taskLabels.ts';

interface TaskListViewProps {
  tasks: Task[];
  currentUser: User;
  loading: boolean;
  onSelectTask: (task: Task) => void;
  onUpdateStatus: (task: Task, status: TaskStatus) => Promise<void>;
  onOpenNewTask: () => void;
}

export function TaskListView({
  tasks,
  currentUser,
  loading,
  onSelectTask,
  onUpdateStatus,
  onOpenNewTask,
}: TaskListViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [scope, setScope] = useState<'all' | 'mine'>('all');

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (scope === 'mine' && task.assigneeId !== currentUser.id && task.ownerId !== currentUser.id) {
        return false;
      }
      if (query) {
        const haystack = `${task.key} ${task.title} ${task.description} ${task.category} ${task.assigneeName ?? ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [tasks, search, statusFilter, priorityFilter, scope, currentUser.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Task List
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            Showing {filteredTasks.length} of {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}.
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by key, title, category, or assignee..."
              aria-label="Search tasks"
              className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All Tasks
              </button>
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'mine'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                My Tasks
              </button>
            </div>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Priorities</option>
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Statuses
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === opt.value
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="px-5 py-3.5 animate-pulse flex items-center justify-between gap-4">
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-28" />
              </div>
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              No matching tasks found
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Try adjusting your search or filter criteria, or create a new task.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3">Key</th>
                    <th className="py-3 px-3">Task</th>
                    <th className="py-3 px-3">Priority</th>
                    <th className="py-3 px-3">Assignee</th>
                    <th className="py-3 px-3">Due</th>
                    <th className="py-3 pl-3 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filteredTasks.map((task) => {
                    const editableStatus = canEditTaskStatus(currentUser, task);
                    const overdue = isOverdue(task);
                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 pl-5 pr-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {task.key}
                        </td>
                        <td className="py-2.5 px-3 max-w-md">
                          <button
                            type="button"
                            onClick={() => onSelectTask(task)}
                            className="text-left group cursor-pointer block w-full"
                          >
                            <span className="font-medium text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 block truncate">
                              {task.title}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {task.category} · Owner: {task.ownerName}
                            </span>
                          </button>
                        </td>
                        <td className={`py-2.5 px-3 text-xs whitespace-nowrap ${getPriorityTextColor(task.priority)}`}>
                          {formatPriorityLabel(task.priority)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {task.assigneeName ?? 'Unassigned'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-xs tabular-nums whitespace-nowrap ${
                            overdue
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatShortDate(task.dueDate)}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                          {editableStatus ? (
                            <select
                              aria-label={`Status for ${task.key}`}
                              value={task.status}
                              onChange={(e) => onUpdateStatus(task, e.target.value as TaskStatus)}
                              className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600 ${getStatusTextColor(task.status)}`}
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className={`text-xs font-medium ${getStatusTextColor(task.status)}`}>
                              {formatStatusLabel(task.status)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
              {filteredTasks.map((task) => {
                const editableStatus = canEditTaskStatus(currentUser, task);
                const overdue = isOverdue(task);
                return (
                  <div key={task.id} className="p-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {task.key}
                        </span>
                        <span className={getPriorityTextColor(task.priority)}>
                          {formatPriorityLabel(task.priority)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {task.category} · {task.assigneeName ?? 'Unassigned'} ·{' '}
                        <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                          {formatShortDate(task.dueDate)}
                        </span>
                      </p>
                    </button>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Owner: {task.ownerName}
                      </span>
                      {editableStatus ? (
                        <select
                          aria-label={`Status for ${task.key}`}
                          value={task.status}
                          onChange={(e) => onUpdateStatus(task, e.target.value as TaskStatus)}
                          className={`min-h-[44px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 ${getStatusTextColor(task.status)}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-xs font-medium ${getStatusTextColor(task.status)}`}>
                          {formatStatusLabel(task.status)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
