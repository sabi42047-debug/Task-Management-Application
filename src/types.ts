export type UserRole = 'admin' | 'member';

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface User {
  id: string;
  name: string;
  email?: string;
  role: UserRole;
  title: string;
  createdAt: string;
}

export interface Task {
  id: string;
  key: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  dueDate: string | null;
  ownerId: string;
  ownerName: string;
  assigneeId: string | null;
  assigneeName: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ActivityType =
  | 'task:created'
  | 'task:updated'
  | 'task:deleted'
  | 'user:joined'
  | 'user:role_updated';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  actorId: string;
  actorName: string;
  summary: string;
  timestamp: string;
}

export type WsServerMessage =
  | { type: 'auth:ok'; user: User; onlineUserIds: string[] }
  | { type: 'auth:error'; message: string }
  | { type: 'task:created'; task: Task; actorId: string }
  | { type: 'task:updated'; task: Task; actorId: string }
  | { type: 'task:deleted'; taskId: string; actorId: string }
  | { type: 'presence:update'; onlineUserIds: string[] }
  | { type: 'activity:new'; activity: ActivityEvent }
  | { type: 'user:updated'; user: User };

export type WsClientMessage = {
  type: 'auth';
  token: string;
};

export interface ApiTraceEntry {
  id: string;
  kind: 'http' | 'ws-in' | 'ws-out';
  method?: string;
  path: string;
  status?: number;
  durationMs?: number;
  summary: string;
  timestamp: string;
}
