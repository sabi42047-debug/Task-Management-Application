import { useEffect, useRef, useState } from 'react';
import type { ActivityEvent, Task, User, WsServerMessage } from '../types.ts';

export type SocketConnectionState = 'disconnected' | 'connecting' | 'connected';

interface UseTaskSocketOptions {
  token: string | null;
  onTaskCreated: (task: Task) => void;
  onTaskUpdated: (task: Task) => void;
  onTaskDeleted: (taskId: string) => void;
  onActivityNew: (activity: ActivityEvent) => void;
  onUserUpdated: (user: User) => void;
  onTrace: (entry: {
    kind: 'ws-in' | 'ws-out';
    path: string;
    summary: string;
  }) => void;
}

export function useTaskSocket({
  token,
  onTaskCreated,
  onTaskUpdated,
  onTaskDeleted,
  onActivityNew,
  onUserUpdated,
  onTrace,
}: UseTaskSocketOptions) {
  const [connectionState, setConnectionState] = useState<SocketConnectionState>('disconnected');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  const callbacksRef = useRef({
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
    onActivityNew,
    onUserUpdated,
    onTrace,
  });

  useEffect(() => {
    callbacksRef.current = {
      onTaskCreated,
      onTaskUpdated,
      onTaskDeleted,
      onActivityNew,
      onUserUpdated,
      onTrace,
    };
  }, [onTaskCreated, onTaskUpdated, onTaskDeleted, onActivityNew, onUserUpdated, onTrace]);

  useEffect(() => {
    if (!token) {
      setConnectionState('disconnected');
      setOnlineUserIds([]);
      return;
    }

    let closedIntentionally = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (closedIntentionally) return;
      setConnectionState('connecting');

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${wsProto}//${window.location.host}/ws`;
      socket = new WebSocket(url);

      socket.onopen = () => {
        if (!socket || closedIntentionally) return;
        socket.send(JSON.stringify({ type: 'auth', token }));
        callbacksRef.current.onTrace({
          kind: 'ws-out',
          path: '/ws',
          summary: 'Sent auth handshake frame',
        });
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as WsServerMessage;
          callbacksRef.current.onTrace({
            kind: 'ws-in',
            path: '/ws',
            summary: `Event ${msg.type}`,
          });

          switch (msg.type) {
            case 'auth:ok':
              attempt = 0;
              setConnectionState('connected');
              setOnlineUserIds(msg.onlineUserIds);
              break;
            case 'presence:update':
              setOnlineUserIds(msg.onlineUserIds);
              break;
            case 'task:created':
              callbacksRef.current.onTaskCreated(msg.task);
              break;
            case 'task:updated':
              callbacksRef.current.onTaskUpdated(msg.task);
              break;
            case 'task:deleted':
              callbacksRef.current.onTaskDeleted(msg.taskId);
              break;
            case 'activity:new':
              callbacksRef.current.onActivityNew(msg.activity);
              break;
            case 'user:updated':
              callbacksRef.current.onUserUpdated(msg.user);
              break;
            case 'auth:error':
              setConnectionState('disconnected');
              break;
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        if (closedIntentionally) return;
        setConnectionState('disconnected');
        const delayMs = Math.min(8000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delayMs);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      closedIntentionally = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [token]);

  return { connectionState, onlineUserIds };
}
