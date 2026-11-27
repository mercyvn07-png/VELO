import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, featureAuditCatalog, integrationStatus } from './config/env.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import communityRoutes from './routes/community.routes.js';
import demoRoutes from './routes/demo.routes.js';
import emergencyRoutes from './routes/emergency.routes.js';
import empowerRoutes from './routes/empower.routes.js';
import journeyRoutes from './routes/journey.routes.js';
import legalaidRoutes from './routes/legalaid.routes.js';
import locationsRoutes from './routes/locations.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import plannerRoutes from './routes/planner.routes.js';
import safecircleRoutes from './routes/safecircle.routes.js';
import verifyRoutes from './routes/verify.routes.js';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : [env.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  const sensitiveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'VELO',
      demoMode: env.demoMode,
      integrations: integrationStatus,
      featureAudit: featureAuditCatalog,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', sensitiveLimiter, authRoutes);
  app.use('/api/v1/planner', plannerRoutes);
  app.use('/api/v1/verify', verifyRoutes);
  app.use('/api/v1/journeys', journeyRoutes);
  app.use('/api/v1/safecircle', safecircleRoutes);
  app.use('/api/v1/emergency', emergencyRoutes);
  app.use('/api/v1/community', communityRoutes);
  app.use('/api/v1/legalaid', legalaidRoutes);
  app.use('/api/v1/locations', locationsRoutes);
  app.use('/api/v1/empower', empowerRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/demo', demoRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled API Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
