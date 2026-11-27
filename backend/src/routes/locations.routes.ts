import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';
import { DEMO_PLACES } from './planner.routes.js';

const router = Router();

router.get('/saved', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const places = db
    .prepare('SELECT * FROM saved_places WHERE user_id = ? ORDER BY created_at ASC')
    .all(req.user!.id);
  res.json({ places });
});

const savedSchema = z.object({
  label: z.string().min(1).max(80),
  category: z.enum(['home', 'college', 'workplace', 'custom']).default('custom'),
  address: z.string().min(2).max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

router.post('/saved', authenticate, (req: AuthedRequest, res) => {
  const parsed = savedSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid saved place payload' });
    return;
  }
  const d = parsed.data;
  const id = uuidv4();
  const db = getDb();
  db.prepare(`
    INSERT INTO saved_places (id, user_id, label, category, address, lat, lng)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.label, d.category, d.address, d.lat, d.lng);
  res.status(201).json({ id, ...d });
});

router.delete('/saved/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM saved_places WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

router.get('/recent', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const recent = db
    .prepare('SELECT * FROM recent_locations WHERE user_id = ? ORDER BY used_at DESC LIMIT 8')
    .all(req.user!.id);
  res.json({ recent });
});

router.post('/recent', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    address: z.string().min(2).max(200),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    source: z.string().max(40).default('manual'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid recent location payload' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare('DELETE FROM recent_locations WHERE user_id = ? AND address = ?').run(req.user!.id, d.address);
  const id = uuidv4();
  db.prepare(`
    INSERT INTO recent_locations (id, user_id, address, lat, lng, source)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.address, d.lat, d.lng, d.source);
  res.status(201).json({ id, ...d });
});

// Polite Geocoding Adapter (OSM Nominatim with local demo landmark fallback)
router.get('/search', authenticate, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    res.json({ results: [], source: 'none' });
    return;
  }

  const localMatches = DEMO_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      p.area.toLowerCase().includes(q.toLowerCase())
  ).map((p) => ({
    label: `${p.name}, ${p.area}, Chennai`,
    lat: p.lat,
    lng: p.lng,
    sourceType: 'demo_landmark',
  }));

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&q=${encodeURIComponent(q)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'VELO-WomenSafety-Platform/1.0 (local-prototype)',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (response.ok) {
      const items = (await response.json()) as Array<{ display_name: string; lat: string; lon: string }>;
      const osmResults = items.map((item) => ({
        label: item.display_name,
        lat: Number(Number(item.lat).toFixed(5)),
        lng: Number(Number(item.lon).toFixed(5)),
        sourceType: 'openstreetmap_nominatim',
      }));
      const combined = [...osmResults, ...localMatches].slice(0, 6);
      res.json({ results: combined, source: osmResults.length > 0 ? 'openstreetmap_nominatim' : 'demo_fallback' });
      return;
    }
  } catch {
    // Graceful offline / rate-limit fallback
  }

  res.json({
    results: localMatches,
    source: 'demo_fallback',
    notice: 'External Nominatim search unavailable or offline; showing matching local demo landmarks.',
  });
});

router.get('/reverse', authenticate, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid lat and lng required' });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'VELO-WomenSafety-Platform/1.0 (local-prototype)' },
    });
    clearTimeout(timer);
    if (response.ok) {
      const data = (await response.json()) as { display_name?: string };
      if (data.display_name) {
        res.json({ address: data.display_name, source: 'openstreetmap_nominatim' });
        return;
      }
    }
  } catch {
    // Fallback below
  }

  res.json({
    address: `Selected Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    source: 'coordinates_fallback',
  });
});

export default router;
