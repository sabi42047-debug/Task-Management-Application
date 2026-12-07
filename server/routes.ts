import crypto from 'node:crypto';
import { Router } from 'express';
import {
  hashPassword,
  requireAdmin,
  requireAuth,
  sanitizeUser,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { loadState, mutateState } from './store.ts';
import { broadcastEvent, getAuthenticatedClientCount } from './ws.ts';
import type {
  ActivityEvent,
  ActivityType,
  Task,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../src/types.ts';

const VALID_STATUSES: ReadonlySet<TaskStatus> = new Set([
  'todo',
  'in_progress',
  'in_review',
  'done',
]);

const VALID_PRIORITIES: ReadonlySet<TaskPriority> = new Set([
  'low',
  'medium',
  'high',
  'urgent',
]);

const VALID_ROLES: ReadonlySet<UserRole> = new Set(['admin', 'member']);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createActivity(
  type: ActivityType,
  actorId: string,
  actorName: string,
  summary: string,
): ActivityEvent {
  return {
    id: crypto.randomUUID(),
    type,
    actorId,
    actorName,
    summary,
    timestamp: new Date().toISOString(),
  };
}

function normalizeOptionalDate(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;
  return trimmed;
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      uptimeSeconds: Math.round(process.uptime()),
      websocketClients: getAuthenticatedClientCount(),
    });
  });

  router.post('/auth/register', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const title = typeof body?.title === 'string' ? body.title.trim() : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters' });
      return;
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters' });
      return;
    }
    if (title.length > 80) {
      res.status(400).json({ error: 'Job title must be 80 characters or fewer' });
      return;
    }

    const { hash, salt } = await hashPassword(password);

    const outcome = await mutateState((state) => {
      const existing = state.users.find((u) => u.email === email);
      if (existing) {
        return { conflict: true as const };
      }

      const role: UserRole = state.users.length === 0 ? 'admin' : 'member';
      const now = new Date().toISOString();
      const created = {
        id: crypto.randomUUID(),
        name,
        email,
        role,
        title: title || (role === 'admin' ? 'Workspace Lead' : 'Product Contributor'),
        createdAt: now,
        passwordHash: hash,
        passwordSalt: salt,
      };
      state.users.push(created);

      const activity = createActivity(
        'user:joined',
        created.id,
        created.name,
        `${created.name} joined the workspace as ${created.role}`,
      );
      state.activities.unshift(activity);
      state.activities = state.activities.slice(0, 100);

      return { conflict: false as const, user: created, activity };
    });

    if (outcome.conflict) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const token = signAuthToken(outcome.user);
    broadcastEvent({ type: 'activity:new', activity: outcome.activity });
    broadcastEvent({ type: 'user:updated', user: sanitizeUser(outcome.user, false) });

    res.status(201).json({
      token,
      user: sanitizeUser(outcome.user, true),
    });
  });

  router.post('/auth/login', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!EMAIL_PATTERN.test(email) || password.length === 0) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const state = await loadState();
    const user = state.users.find((u) => u.email === email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signAuthToken(user);
    res.json({
      token,
      user: sanitizeUser(user, true),
    });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!, true) });
  });

  router.get('/users', requireAuth, async (req: AuthenticatedRequest, res) => {
    const state = await loadState();
    const isAdmin = req.authUser!.role === 'admin';
    const users = state.users.map((u) =>
      sanitizeUser(u, isAdmin || u.id === req.authUser!.id),
    );
    res.json({ users });
  });

  router.patch(
    '/users/:id/role',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      const targetId = req.params.id;
      const body = req.body as Record<string, unknown> | undefined;
      const role = body?.role;

      if (typeof role !== 'string' || !VALID_ROLES.has(role as UserRole)) {
        res.status(400).json({ error: 'Role must be "admin" or "member"' });
        return;
      }

      const result = await mutateState((state) => {
        const target = state.users.find((u) => u.id === targetId);
        if (!target) {
          return { error: 'User not found', status: 404 as const };
        }
        const adminCount = state.users.filter((u) => u.role === 'admin').length;
        if (target.role === 'admin' && role === 'member' && adminCount <= 1) {
          return {
            error: 'At least one workspace admin must remain active',
            status: 400 as const,
          };
        }

        target.role = role as UserRole;
        const activity = createActivity(
          'user:role_updated',
          req.authUser!.id,
          req.authUser!.name,
          `${req.authUser!.name} updated ${target.name}'s role to ${target.role}`,
        );
        state.activities.unshift(activity);
        state.activities = state.activities.slice(0, 100);

        return { status: 200 as const, user: target, activity };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      const sanitized = sanitizeUser(result.user, false);
      broadcastEvent({ type: 'user:updated', user: sanitized });
      broadcastEvent({ type: 'activity:new', activity: result.activity });

      res.json({ user: sanitizeUser(result.user, true) });
    },
  );

  router.get('/tasks', requireAuth, async (req: AuthenticatedRequest, res) => {
    const state = await loadState();
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const priorityFilter = typeof req.query.priority === 'string' ? req.query.priority : '';
    const scopeFilter = typeof req.query.scope === 'string' ? req.query.scope : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const filtered = state.tasks.filter((task) => {
      if (statusFilter && statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter && priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }
      if (
        scopeFilter === 'mine' &&
        task.assigneeId !== req.authUser!.id &&
        task.ownerId !== req.authUser!.id
      ) {
        return false;
      }
      if (search) {
        const haystack =
          `${task.key} ${task.title} ${task.description} ${task.category} ${task.assigneeName ?? ''}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    res.json({ tasks: filtered });
  });

  router.post('/tasks', requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const status = typeof body?.status === 'string' ? body.status : 'todo';
    const priority = typeof body?.priority === 'string' ? body.priority : 'medium';
    const category = typeof body?.category === 'string' ? body.category.trim() : 'General';
    const assigneeIdRaw = typeof body?.assigneeId === 'string' ? body.assigneeId.trim() : '';
    const dueDate = normalizeOptionalDate(body?.dueDate);

    if (title.length < 1 || title.length > 140) {
      res.status(400).json({ error: 'Task title must be between 1 and 140 characters' });
      return;
    }
    if (description.length > 2000) {
      res.status(400).json({ error: 'Description must be 2000 characters or fewer' });
      return;
    }
    if (!VALID_STATUSES.has(status as TaskStatus)) {
      res.status(400).json({ error: 'Invalid task status' });
      return;
    }
    if (!VALID_PRIORITIES.has(priority as TaskPriority)) {
      res.status(400).json({ error: 'Invalid task priority' });
      return;
    }
    if (category.length > 48) {
      res.status(400).json({ error: 'Category must be 48 characters or fewer' });
      return;
    }
    if (body?.dueDate !== undefined && dueDate === undefined) {
      res.status(400).json({ error: 'Due date must use YYYY-MM-DD format' });
      return;
    }

    const created = await mutateState((state) => {
      let assigneeId: string | null = null;
      let assigneeName: string | null = null;
      if (assigneeIdRaw) {
        const assignee = state.users.find((u) => u.id === assigneeIdRaw);
        if (!assignee) {
          return { error: 'Assigned user was not found', status: 400 as const };
        }
        assigneeId = assignee.id;
        assigneeName = assignee.name;
      }

      const taskNumber = state.nextTaskNumber;
      state.nextTaskNumber += 1;
      const now = new Date().toISOString();

      const task: Task = {
        id: crypto.randomUUID(),
        key: `CAD-${taskNumber}`,
        title,
        description,
        status: status as TaskStatus,
        priority: priority as TaskPriority,
        category: category || 'General',
        dueDate: dueDate ?? null,
        ownerId: req.authUser!.id,
        ownerName: req.authUser!.name,
        assigneeId,
        assigneeName,
        createdAt: now,
        updatedAt: now,
      };

      state.tasks.unshift(task);
      const activity = createActivity(
        'task:created',
        req.authUser!.id,
        req.authUser!.name,
        `${req.authUser!.name} created ${task.key}: ${task.title}`,
      );
      state.activities.unshift(activity);
      state.activities = state.activities.slice(0, 100);

      return { status: 201 as const, task, activity };
    });

    if ('error' in created) {
      res.status(created.status).json({ error: created.error });
      return;
    }

    broadcastEvent({ type: 'task:created', task: created.task, actorId: req.authUser!.id });
    broadcastEvent({ type: 'activity:new', activity: created.activity });

    res.status(201).json({ task: created.task });
  });

  router.post('/tasks/seed', requireAuth, async (req: AuthenticatedRequest, res) => {
    const result = await mutateState((state) => {
      if (state.tasks.length > 0) {
        return { alreadyPopulated: true as const };
      }

      const today = new Date();
      const plusDays = (days: number): string => {
        const date = new Date(today.getTime() + days * 86_400_000);
        return date.toISOString().slice(0, 10);
      };

      const templates: Array<{
        title: string;
        description: string;
        status: TaskStatus;
        priority: TaskPriority;
        category: string;
        dueDate: string;
      }> = [
        {
          title: 'Finalize REST API rate-limit middleware',
          description: 'Configure per-route throttling and structured JSON error responses for authenticated endpoints.',
          status: 'in_progress',
          priority: 'high',
          category: 'Backend',
          dueDate: plusDays(2),
        },
        {
          title: 'Audit WebSocket reconnection backoff',
          description: 'Verify client socket reconnects cleanly when network drops and refreshes task presence.',
          status: 'in_review',
          priority: 'urgent',
          category: 'Realtime',
          dueDate: plusDays(1),
        },
        {
          title: 'Build mobile drawer navigation & filter bar',
          description: 'Ensure touch targets stay at least 44px on narrow viewports with responsive kanban scrolling.',
          status: 'done',
          priority: 'medium',
          category: 'Frontend',
          dueDate: plusDays(-1),
        },
        {
          title: 'Document role-based task permissions',
          description: 'Outline admin, task owner, and assignee capabilities across PATCH and DELETE routes.',
          status: 'todo',
          priority: 'medium',
          category: 'Security',
          dueDate: plusDays(4),
        },
        {
          title: 'Add CSV export for sprint task report',
          description: 'Allow leads to export filtered task lists with tabular timestamps and assignee metadata.',
          status: 'todo',
          priority: 'low',
          category: 'Operations',
          dueDate: plusDays(7),
        },
      ];

      const now = new Date().toISOString();
      const createdTasks: Task[] = templates.map((item) => {
        const taskNumber = state.nextTaskNumber;
        state.nextTaskNumber += 1;
        return {
          id: crypto.randomUUID(),
          key: `CAD-${taskNumber}`,
          title: item.title,
          description: item.description,
          status: item.status,
          priority: item.priority,
          category: item.category,
          dueDate: item.dueDate,
          ownerId: req.authUser!.id,
          ownerName: req.authUser!.name,
          assigneeId: req.authUser!.id,
          assigneeName: req.authUser!.name,
          createdAt: now,
          updatedAt: now,
        };
      });

      state.tasks.unshift(...createdTasks);
      const activity = createActivity(
        'task:created',
        req.authUser!.id,
        req.authUser!.name,
        `${req.authUser!.name} loaded ${createdTasks.length} starter workspace tasks`,
      );
      state.activities.unshift(activity);
      state.activities = state.activities.slice(0, 100);

      return { alreadyPopulated: false as const, tasks: createdTasks, activity };
    });

    if (result.alreadyPopulated) {
      res.status(409).json({ error: 'Workspace already contains tasks' });
      return;
    }

    for (const task of result.tasks) {
      broadcastEvent({ type: 'task:created', task, actorId: req.authUser!.id });
    }
    broadcastEvent({ type: 'activity:new', activity: result.activity });

    res.status(201).json({ tasks: result.tasks });
  });

  router.patch('/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const taskId = req.params.id;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const actor = req.authUser!;

    const result = await mutateState((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) {
        return { status: 404 as const, error: 'Task not found' };
      }

      const isAdminOrOwner = actor.role === 'admin' || task.ownerId === actor.id;
      const isAssignee = task.assigneeId === actor.id;

      if (!isAdminOrOwner && !isAssignee) {
        return {
          status: 403 as const,
          error: 'Only the task owner, assignee (status only), or an admin can edit this task',
        };
      }

      const allowedKeys = Object.keys(body);
      if (!isAdminOrOwner && isAssignee) {
        const nonStatusKeys = allowedKeys.filter((key) => key !== 'status');
        if (nonStatusKeys.length > 0) {
          return {
            status: 403 as const,
            error: 'Assignees who do not own a task can only update its workflow status',
          };
        }
      }

      if (body.title !== undefined) {
        if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 140) {
          return { status: 400 as const, error: 'Task title must be between 1 and 140 characters' };
        }
        task.title = body.title.trim();
      }

      if (body.description !== undefined) {
        if (typeof body.description !== 'string' || body.description.trim().length > 2000) {
          return { status: 400 as const, error: 'Description must be 2000 characters or fewer' };
        }
        task.description = body.description.trim();
      }

      if (body.status !== undefined) {
        if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status as TaskStatus)) {
          return { status: 400 as const, error: 'Invalid task status' };
        }
        task.status = body.status as TaskStatus;
      }

      if (body.priority !== undefined) {
        if (
          typeof body.priority !== 'string' ||
          !VALID_PRIORITIES.has(body.priority as TaskPriority)
        ) {
          return { status: 400 as const, error: 'Invalid task priority' };
        }
        task.priority = body.priority as TaskPriority;
      }

      if (body.category !== undefined) {
        if (typeof body.category !== 'string' || body.category.trim().length > 48) {
          return { status: 400 as const, error: 'Category must be 48 characters or fewer' };
        }
        task.category = body.category.trim() || 'General';
      }

      if (body.dueDate !== undefined) {
        const normalizedDate = normalizeOptionalDate(body.dueDate);
        if (normalizedDate === undefined) {
          return { status: 400 as const, error: 'Due date must use YYYY-MM-DD format' };
        }
        task.dueDate = normalizedDate;
      }

      if (body.assigneeId !== undefined) {
        if (body.assigneeId === null || body.assigneeId === '') {
          task.assigneeId = null;
          task.assigneeName = null;
        } else if (typeof body.assigneeId === 'string') {
          const assignee = state.users.find((u) => u.id === body.assigneeId);
          if (!assignee) {
            return { status: 400 as const, error: 'Assigned user was not found' };
          }
          task.assigneeId = assignee.id;
          task.assigneeName = assignee.name;
        } else {
          return { status: 400 as const, error: 'Invalid assigneeId' };
        }
      }

      task.updatedAt = new Date().toISOString();

      const activity = createActivity(
        'task:updated',
        actor.id,
        actor.name,
        `${actor.name} updated ${task.key} (${task.status.replace('_', ' ')})`,
      );
      state.activities.unshift(activity);
      state.activities = state.activities.slice(0, 100);

      return { status: 200 as const, task, activity };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    broadcastEvent({ type: 'task:updated', task: result.task, actorId: actor.id });
    broadcastEvent({ type: 'activity:new', activity: result.activity });

    res.json({ task: result.task });
  });

  router.delete('/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const taskId = req.params.id;
    const actor = req.authUser!;

    const result = await mutateState((state) => {
      const index = state.tasks.findIndex((t) => t.id === taskId);
      if (index === -1) {
        return { status: 404 as const, error: 'Task not found' };
      }
      const existing = state.tasks[index];
      if (actor.role !== 'admin' && existing.ownerId !== actor.id) {
        return {
          status: 403 as const,
          error: 'Only the task owner or an admin can delete this task',
        };
      }

      state.tasks.splice(index, 1);
      const activity = createActivity(
        'task:deleted',
        actor.id,
        actor.name,
        `${actor.name} deleted ${existing.key}: ${existing.title}`,
      );
      state.activities.unshift(activity);
      state.activities = state.activities.slice(0, 100);

      return { status: 200 as const, taskId, activity };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    broadcastEvent({ type: 'task:deleted', taskId: result.taskId, actorId: actor.id });
    broadcastEvent({ type: 'activity:new', activity: result.activity });

    res.json({ deletedId: result.taskId });
  });

  router.get('/activities', requireAuth, async (_req, res) => {
    const state = await loadState();
    res.json({ activities: state.activities.slice(0, 40) });
  });

  return router;
}
