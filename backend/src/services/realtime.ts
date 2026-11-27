import type { Response } from 'express';

interface StreamClient {
  userId: string;
  res: Response;
}

const clients = new Map<string, Set<Response>>();

export function registerSseClient(userId: string, res: Response): () => void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, timestamp: new Date().toISOString() })}\n\n`);

  if (!clients.has(userId)) {
    clients.set(userId, new Set());
  }
  clients.get(userId)!.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20000);

  return () => {
    clearInterval(heartbeat);
    const set = clients.get(userId);
    if (set) {
      set.delete(res);
      if (set.size === 0) clients.delete(userId);
    }
  };
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  const set = clients.get(userId);
  if (!set) return;
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of set) {
    try {
      res.write(serialized);
    } catch {
      set.delete(res);
    }
  }
}

export function emitToUsers(userIds: string[], event: string, payload: unknown): void {
  const unique = new Set(userIds);
  for (const uid of unique) {
    emitToUser(uid, event, payload);
  }
}
