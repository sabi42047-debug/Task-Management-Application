import type { ActivityEvent, Task, User, UserRole } from '../src/types.ts';

export interface StoredUser extends User {
  email: string;
  passwordHash: string;
  passwordSalt: string;
}

export interface DatabaseState {
  nextTaskNumber: number;
  users: StoredUser[];
  tasks: Task[];
  activities: ActivityEvent[];
}

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}
