import { useState } from 'react';
import { Shield } from 'lucide-react';
import type { Task, User, UserRole } from '../types.ts';

interface TeamRolesViewProps {
  users: User[];
  tasks: Task[];
  onlineUserIds: string[];
  currentUser: User;
  onUpdateRole: (userId: string, role: UserRole) => Promise<void>;
}

export function TeamRolesView({
  users,
  tasks,
  onlineUserIds,
  currentUser,
  onUpdateRole,
}: TeamRolesViewProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'admin';

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setError(null);
    setUpdatingId(userId);
    try {
      await onUpdateRole(userId, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Team & Role Authorization
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage workspace members, inspect live presence, and review server-enforced RBAC rules.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Workspace Members
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {users.length} total · {onlineUserIds.length} online
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {users.map((member) => {
            const isOnline = onlineUserIds.includes(member.id);
            const assignedCount = tasks.filter(
              (t) => t.assigneeId === member.id && t.status !== 'done',
            ).length;
            const ownedCount = tasks.filter((t) => t.ownerId === member.id).length;

            return (
              <div
                key={member.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {member.name}
                      {member.id === currentUser.id ? ' (You)' : ''}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {member.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {member.email && (
                      <>
                        <span>{member.email}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="tabular-nums">{assignedCount} active assigned</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{ownedCount} created</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isOnline
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-slate-400 dark:text-slate-500'
                      }
                    >
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-3">
                  {isAdmin ? (
                    <select
                      aria-label={`Role for ${member.name}`}
                      disabled={updatingId === member.id}
                      value={member.role}
                      onChange={(e) => void handleRoleChange(member.id, e.target.value as UserRole)}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {member.role === 'admin' ? 'Admin' : 'Member'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Server-Enforced Authorization Matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 pl-5 pr-3">Operation</th>
                <th className="py-3 px-3">Admin</th>
                <th className="py-3 px-3">Task Owner</th>
                <th className="py-3 px-3">Assignee</th>
                <th className="py-3 pl-3 pr-5">Other Member</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              <tr>
                <td className="py-3 pl-5 pr-3 font-medium text-slate-900 dark:text-white">
                  Create new tasks
                </td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 pl-3 pr-5 text-emerald-700 dark:text-emerald-400">Allowed</td>
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-3 font-medium text-slate-900 dark:text-white">
                  Update task workflow status
                </td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 pl-3 pr-5 text-slate-500 dark:text-slate-400">403 Forbidden</td>
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-3 font-medium text-slate-900 dark:text-white">
                  Edit title, assignee, priority, or delete
                </td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-slate-500 dark:text-slate-400">403 Forbidden</td>
                <td className="py-3 pl-3 pr-5 text-slate-500 dark:text-slate-400">403 Forbidden</td>
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-3 font-medium text-slate-900 dark:text-white">
                  Promote or demote user roles
                </td>
                <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400">Allowed</td>
                <td className="py-3 px-3 text-slate-500 dark:text-slate-400">403 Forbidden</td>
                <td className="py-3 px-3 text-slate-500 dark:text-slate-400">403 Forbidden</td>
                <td className="py-3 pl-3 pr-5 text-slate-500 dark:text-slate-400">403 Forbidden</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
