import fs from 'node:fs/promises';
import path from 'node:path';
import type { DatabaseState } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

const DEFAULT_STATE: DatabaseState = {
  nextTaskNumber: 101,
  users: [],
  tasks: [],
  activities: [],
};

let cachedState: DatabaseState | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function loadState(): Promise<DatabaseState> {
  if (cachedState) {
    return cachedState;
  }
  await ensureDataDir();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    cachedState = {
      nextTaskNumber: typeof parsed.nextTaskNumber === 'number' ? parsed.nextTaskNumber : 101,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    cachedState = {
      nextTaskNumber: DEFAULT_STATE.nextTaskNumber,
      users: [],
      tasks: [],
      activities: [],
    };
    await persistState(cachedState);
  }
  return cachedState;
}

async function persistState(state: DatabaseState): Promise<void> {
  await ensureDataDir();
  const tempFile = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tempFile, DB_FILE);
}

export function mutateState<T>(mutator: (state: DatabaseState) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const state = await loadState();
    const result = await mutator(state);
    await persistState(state);
    return result;
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}
