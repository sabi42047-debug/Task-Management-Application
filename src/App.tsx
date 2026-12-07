import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Kanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen.tsx';
import { ApiInspectorView } from './components/ApiInspectorView.tsx';
import { KanbanBoardView } from './components/KanbanBoardView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { TaskListView } from './components/TaskListView.tsx';
import { TaskModal } from './components/TaskModal.tsx';
import { TeamRolesView } from './components/TeamRolesView.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { useTaskSocket } from './hooks/useTaskSocket.ts';
import type {
  ActivityEvent,
  Task,
  TaskPriority,
  TaskStatus,
  User,
  UserRole,
} from './types.ts';

type WorkspaceTab = 'overview' | 'board' | 'tasks' | 'team' | 'inspector';

function WorkspaceApp() {
  const {
    user,
    token,
    traces,
    logout,
    updateCurrentUser,
    apiFetch,
    recordTrace,
    clearTraces,
  } = useAuth();

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  useEffect(() => {
    if (!token || !user) {
      setTasks([]);
      setUsers([]);
      setActivities([]);
      return;
    }

    let cancelled = false;
    setLoadingData(true);
    setBannerError(null);

    Promise.all([
      apiFetch<{ tasks: Task[] }>('/api/tasks'),
      apiFetch<{ users: User[] }>('/api/users'),
      apiFetch<{ activities: ActivityEvent[] }>('/api/activities'),
    ])
      .then(([tasksRes, usersRes, activitiesRes]) => {
        if (cancelled) return;
        setTasks(tasksRes.tasks);
        setUsers(usersRes.users);
        setActivities(activitiesRes.activities);
      })
      .catch((err) => {
        if (cancelled) return;
        setBannerError(err instanceof Error ? err.message : 'Failed to load workspace data');
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, user?.id, apiFetch]);

  const handleTaskCreated = useCallback((task: Task) => {
    setTasks((prev) => (prev.some((item) => item.id === task.id) ? prev : [task, ...prev]));
  }, []);

  const handleTaskUpdated = useCallback((task: Task) => {
    setTasks((prev) => {
      const exists = prev.some((item) => item.id === task.id);
      if (!exists) return [task, ...prev];
      return prev.map((item) => (item.id === task.id ? task : item));
    });
  }, []);

  const handleTaskDeleted = useCallback((taskId: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== taskId));
  }, []);

  const handleActivityNew = useCallback((activity: ActivityEvent) => {
    setActivities((prev) =>
      prev.some((item) => item.id === activity.id) ? prev : [activity, ...prev].slice(0, 40),
    );
  }, []);

  const handleUserUpdated = useCallback(
    (updatedUser: User) => {
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === updatedUser.id);
        if (!exists) return [...prev, updatedUser];
        return prev.map((u) => (u.id === updatedUser.id ? { ...u, ...updatedUser } : u));
      });
      updateCurrentUser(updatedUser);
    },
    [updateCurrentUser],
  );

  const { connectionState, onlineUserIds } = useTaskSocket({
    token,
    onTaskCreated: handleTaskCreated,
    onTaskUpdated: handleTaskUpdated,
    onTaskDeleted: handleTaskDeleted,
    onActivityNew: handleActivityNew,
    onUserUpdated: handleUserUpdated,
    onTrace: recordTrace,
  });

  if (!user || !token) {
    return <AuthScreen theme={theme} onToggleTheme={toggleTheme} />;
  }

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload: {
    id?: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: string;
    dueDate: string | null;
    assigneeId: string | null;
  }) => {
    setBannerError(null);
    if (payload.id) {
      const existing = tasks.find((t) => t.id === payload.id);
      const isAdminOrOwner = user.role === 'admin' || existing?.ownerId === user.id;
      const body = isAdminOrOwner
        ? {
            title: payload.title,
            description: payload.description,
            status: payload.status,
            priority: payload.priority,
            category: payload.category,
            dueDate: payload.dueDate,
            assigneeId: payload.assigneeId,
          }
        : { status: payload.status };

      const res = await apiFetch<{ task: Task }>(`/api/tasks/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      handleTaskUpdated(res.task);
    } else {
      const res = await apiFetch<{ task: Task }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      handleTaskCreated(res.task);
    }
  };

  const handleUpdateStatus = async (task: Task, nextStatus: TaskStatus) => {
    setBannerError(null);
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
    );
    try {
      const res = await apiFetch<{ task: Task }>(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      handleTaskUpdated(res.task);
    } catch (err) {
      setTasks(previousTasks);
      setBannerError(err instanceof Error ? err.message : 'Unable to update task status');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBannerError(null);
    await apiFetch<{ deletedId: string }>(`/api/tasks/${taskId}`, {
      method: 'DELETE',
    });
    handleTaskDeleted(taskId);
  };

  const handleUpdateRole = async (userId: string, role: UserRole) => {
    const res = await apiFetch<{ user: User }>(`/api/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    handleUserUpdated(res.user);
  };

  const handleSeedSampleTasks = async () => {
    setBannerError(null);
    setSeeding(true);
    try {
      const res = await apiFetch<{ tasks: Task[] }>('/api/tasks/seed', {
        method: 'POST',
      });
      setTasks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const additions = res.tasks.filter((t) => !existingIds.has(t.id));
        return [...additions, ...prev];
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to load sample tasks');
    } finally {
      setSeeding(false);
    }
  };

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'board', label: 'Board', icon: Kanban },
    { id: 'tasks', label: 'Tasks', icon: ListTodo },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'inspector', label: 'API Inspector', icon: Activity },
  ];

  const selectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            Cadence
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.slice(0, 4).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-blue-600 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 ease-settle lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-6">
            <div className="flex items-center justify-between lg:hidden pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                Workspace
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="px-3 text-xs font-medium text-slate-400 dark:text-slate-500 mb-2">
                Navigation
              </p>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'tasks' && (
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {tasks.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="px-3 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                Realtime Socket
              </p>
              <div className="flex items-center gap-2 text-xs">
                {connectionState === 'connected' ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      Live sync connected
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {connectionState === 'connecting' ? 'Connecting...' : 'Reconnecting...'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="px-1 space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {user.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.role === 'admin' ? 'Admin' : 'Member'} · {user.title}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={logout}
                className="flex-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {bannerError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-4"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs font-medium underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              tasks={tasks}
              users={users}
              activities={activities}
              onlineUserIds={onlineUserIds}
              currentUser={user}
              loading={loadingData}
              onSelectTask={openEditModal}
              onUpdateStatus={handleUpdateStatus}
              onOpenNewTask={openCreateModal}
              onSeedSampleTasks={handleSeedSampleTasks}
              seeding={seeding}
            />
          )}

          {activeTab === 'board' && (
            <KanbanBoardView
              tasks={tasks}
              currentUser={user}
              onSelectTask={openEditModal}
              onUpdateStatus={handleUpdateStatus}
              onOpenNewTask={openCreateModal}
            />
          )}

          {activeTab === 'tasks' && (
            <TaskListView
              tasks={tasks}
              currentUser={user}
              loading={loadingData}
              onSelectTask={openEditModal}
              onUpdateStatus={handleUpdateStatus}
              onOpenNewTask={openCreateModal}
            />
          )}

          {activeTab === 'team' && (
            <TeamRolesView
              users={users}
              tasks={tasks}
              onlineUserIds={onlineUserIds}
              currentUser={user}
              onUpdateRole={handleUpdateRole}
            />
          )}

          {activeTab === 'inspector' && (
            <ApiInspectorView
              traces={traces}
              connectionState={connectionState}
              onClearTraces={clearTraces}
            />
          )}
        </main>
      </div>

      <TaskModal
        isOpen={modalOpen}
        task={editingTask}
        currentUser={user}
        users={users}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceApp />
    </AuthProvider>
  );
}
