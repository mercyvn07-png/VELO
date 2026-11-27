import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';

const router = Router();

router.get('/opportunities', authenticate, (req: AuthedRequest, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const db = getDb();

  let rows = db.prepare('SELECT * FROM empower_opportunities ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  if (category !== 'all') {
    rows = rows.filter((r) => r.category === category);
  }

  const bookmarks = db
    .prepare('SELECT opportunity_id FROM empower_bookmarks WHERE user_id = ?')
    .all(req.user!.id) as Array<{ opportunity_id: string }>;
  const bookmarkedSet = new Set(bookmarks.map((b) => b.opportunity_id));

  res.json({
    disclaimer:
      'EmpowerHer listings include clearly labelled demonstration opportunities and public national portal references for women independence and mobility.',
    opportunities: rows.map((r) => ({
      ...r,
      is_demo_listing: Boolean(r.is_demo_listing),
      bookmarked: bookmarkedSet.has(String(r.id)),
    })),
  });
});

router.post('/opportunities/:id/bookmark', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM empower_bookmarks WHERE user_id = ? AND opportunity_id = ?')
    .get(req.user!.id, req.params.id) as { id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM empower_bookmarks WHERE id = ?').run(existing.id);
    res.json({ bookmarked: false });
    return;
  }

  db.prepare('INSERT INTO empower_bookmarks (id, user_id, opportunity_id) VALUES (?, ?, ?)').run(
    uuidv4(),
    req.user!.id,
    req.params.id
  );
  res.json({ bookmarked: true });
});

export default router;
