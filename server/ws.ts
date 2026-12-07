import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { sanitizeUser, verifyAuthToken } from './auth.ts';
import type { WsClientMessage, WsServerMessage } from '../src/types.ts';

interface ClientEntry {
  socket: WebSocket;
  userId: string | null;
}

const clients = new Set<ClientEntry>();

function getOnlineUserIds(): string[] {
  const ids = new Set<string>();
  for (const client of clients) {
    if (client.userId && client.socket.readyState === WebSocket.OPEN) {
      ids.add(client.userId);
    }
  }
  return Array.from(ids);
}

function sendJson(socket: WebSocket, message: WsServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

export function broadcastEvent(message: WsServerMessage): void {
  for (const client of clients) {
    if (client.userId && client.socket.readyState === WebSocket.OPEN) {
      sendJson(client.socket, message);
    }
  }
}

export function getAuthenticatedClientCount(): number {
  let count = 0;
  for (const client of clients) {
    if (client.userId && client.socket.readyState === WebSocket.OPEN) {
      count += 1;
    }
  }
  return count;
}

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    const entry: ClientEntry = { socket, userId: null };
    clients.add(entry);

    const authTimeout = setTimeout(() => {
      if (!entry.userId && socket.readyState === WebSocket.OPEN) {
        sendJson(socket, { type: 'auth:error', message: 'Authentication timeout' });
        socket.close(4001, 'Authentication timeout');
      }
    }, 5000);

    socket.on('message', async (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const msg = JSON.parse(text) as WsClientMessage;
        if (msg && msg.type === 'auth' && typeof msg.token === 'string') {
          const user = await verifyAuthToken(msg.token);
          if (!user) {
            sendJson(socket, { type: 'auth:error', message: 'Invalid session token' });
            socket.close(4001, 'Invalid session token');
            return;
          }
          clearTimeout(authTimeout);
          entry.userId = user.id;
          const onlineUserIds = getOnlineUserIds();
          sendJson(socket, {
            type: 'auth:ok',
            user: sanitizeUser(user, true),
            onlineUserIds,
          });
          broadcastEvent({ type: 'presence:update', onlineUserIds });
        }
      } catch {
        sendJson(socket, { type: 'auth:error', message: 'Malformed message' });
      }
    });

    socket.on('close', () => {
      clearTimeout(authTimeout);
      const wasAuthenticated = Boolean(entry.userId);
      clients.delete(entry);
      if (wasAuthenticated) {
        broadcastEvent({ type: 'presence:update', onlineUserIds: getOnlineUserIds() });
      }
    });

    socket.on('error', () => {
      clearTimeout(authTimeout);
      clients.delete(entry);
    });
  });

  return wss;
}
