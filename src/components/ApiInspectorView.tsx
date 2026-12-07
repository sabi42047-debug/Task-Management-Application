import { Trash2 } from 'lucide-react';
import type { ApiTraceEntry } from '../types.ts';
import type { SocketConnectionState } from '../hooks/useTaskSocket.ts';

interface ApiInspectorViewProps {
  traces: ApiTraceEntry[];
  connectionState: SocketConnectionState;
  onClearTraces: () => void;
}

const ENDPOINTS = [
  { method: 'POST', path: '/api/auth/register', auth: 'Public', desc: 'Create user with scrypt hash & signed Bearer token' },
  { method: 'POST', path: '/api/auth/login', auth: 'Public', desc: 'Verify password and issue 24h Bearer token' },
  { method: 'GET', path: '/api/tasks', auth: 'Bearer', desc: 'Fetch tasks with optional status, priority, scope, search filters' },
  { method: 'POST', path: '/api/tasks', auth: 'Bearer', desc: 'Create task & broadcast task:created over WebSocket' },
  { method: 'PATCH', path: '/api/tasks/:id', auth: 'Owner / Assignee / Admin', desc: 'Partial update enforcing field-level RBAC rules' },
  { method: 'DELETE', path: '/api/tasks/:id', auth: 'Owner / Admin', desc: 'Delete task & broadcast task:deleted over WebSocket' },
  { method: 'PATCH', path: '/api/users/:id/role', auth: 'Admin Only', desc: 'Update member role and broadcast user:updated' },
  { method: 'WS', path: '/ws', auth: 'Token Frame', desc: 'Real-time task, presence, and activity event stream' },
];

export function ApiInspectorView({
  traces,
  connectionState,
  onClearTraces,
}: ApiInspectorViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            API & WebSocket Inspector
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect live REST requests and WebSocket frames exchanged between this client and the Express server.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearTraces}
          className="min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Clear Log</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Captured Session Traffic
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              WebSocket: {connectionState} · {traces.length} events
            </span>
          </div>

          {traces.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Perform any task mutation or navigation action to inspect live HTTP & WebSocket frames.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
              {traces.map((entry) => (
                <div key={entry.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {entry.kind === 'http'
                          ? entry.method
                          : entry.kind === 'ws-in'
                            ? 'WS IN'
                            : 'WS OUT'}
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {entry.path}
                      </span>
                      {entry.status !== undefined && (
                        <span
                          className={`font-mono tabular-nums ${
                            entry.status >= 400
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {entry.status}
                        </span>
                      )}
                      {entry.durationMs !== undefined && (
                        <span className="font-mono text-slate-400 tabular-nums">
                          {entry.durationMs}ms
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">{entry.summary}</p>
                  </div>
                  <span className="font-mono text-slate-400 tabular-nums shrink-0">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Server Endpoint Reference
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {ENDPOINTS.map((item) => (
              <div key={`${item.method}-${item.path}`} className="px-5 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {item.method} {item.path}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {item.auth}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
