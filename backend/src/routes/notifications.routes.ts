import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';
import { registerSseClient } from '../services/realtime.js';

const router = Router();

router.get('/stream', authenticate, (req: AuthedRequest, res) => {
  const unregister = registerSseClient(req.user!.id, res);
  req.on('close', unregister);
});

router.get('/', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
    .all(req.user!.id);
  const unreadCount = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user!.id) as { cnt: number };

  res.json({ notifications, unreadCount: unreadCount.cnt });
});

router.post('/:id/read', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ read: true });
});

router.post('/read-all', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ readAll: true });
});

export default router;
