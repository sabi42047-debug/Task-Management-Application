import type { Task, TaskPriority, TaskStatus, User } from '../types.ts';

export const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'in_review', label: 'In Review' },
  { value: 'done', label: 'Done' },
];

export const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export function formatStatusLabel(status: TaskStatus): string {
  switch (status) {
    case 'todo':
      return 'To Do';
    case 'in_progress':
      return 'In Progress';
    case 'in_review':
      return 'In Review';
    case 'done':
      return 'Done';
  }
}

export function formatPriorityLabel(priority: TaskPriority): string {
  switch (priority) {
    case 'low':
      return 'Low';
    case 'medium':
      return 'Medium';
    case 'high':
      return 'High';
    case 'urgent':
      return 'Urgent';
  }
}

export function getStatusTextColor(status: TaskStatus): string {
  switch (status) {
    case 'done':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'in_progress':
      return 'text-blue-700 dark:text-blue-400';
    case 'in_review':
      return 'text-amber-700 dark:text-amber-400';
    case 'todo':
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function getPriorityTextColor(priority: TaskPriority): string {
  switch (priority) {
    case 'urgent':
      return 'text-red-700 dark:text-red-400 font-semibold';
    case 'high':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    case 'medium':
      return 'text-slate-700 dark:text-slate-300';
    case 'low':
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function formatShortDate(isoOrDate: string | null): string {
  if (!isoOrDate) return 'No due date';
  const date = isoOrDate.length === 10 ? new Date(`${isoOrDate}T00:00:00`) : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatRelativeTime(iso: string): string {
  const diffSeconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const mins = Math.floor(diffSeconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function isOverdue(task: Task): boolean {
  if (!task.dueDate || task.status === 'done') return false;
  const today = new Date().toISOString().slice(0, 10);
  return task.dueDate < today;
}

export function canEditTaskFields(user: User | null, task: Task): boolean {
  if (!user) return false;
  return user.role === 'admin' || task.ownerId === user.id;
}

export function canEditTaskStatus(user: User | null, task: Task): boolean {
  if (!user) return false;
  return user.role === 'admin' || task.ownerId === user.id || task.assigneeId === user.id;
}

export function canDeleteTask(user: User | null, task: Task): boolean {
  if (!user) return false;
  return user.role === 'admin' || task.ownerId === user.id;
}
