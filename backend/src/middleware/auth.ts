import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';

export type UserRole = 'passenger' | 'guardian' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, fullName: user.fullName },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export function authenticate(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : queryToken;

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as {
      sub: string;
      email: string;
      role: UserRole;
      fullName: string;
    };
    const db = getDb();
    const row = db.prepare('SELECT id, account_status, role FROM users WHERE id = ?').get(decoded.sub) as
      | { id: string; account_status: string; role: UserRole }
      | undefined;

    if (!row || row.account_status !== 'active') {
      res.status(401).json({ error: 'Account inactive or not found' });
      return;
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: row.role,
      fullName: decoded.fullName,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Access restricted to roles: ${roles.join(', ')}` });
      return;
    }
    next();
  };
}

export function logAudit(
  actorUserId: string | null,
  actorRole: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), actorUserId, actorRole, action, targetType, targetId, JSON.stringify(details));
}

export function logAccess(
  actorUserId: string,
  subjectUserId: string,
  resourceType: string,
  resourceId: string | null,
  purpose: string
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO access_logs (id, actor_user_id, subject_user_id, resource_type, resource_id, purpose)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), actorUserId, subjectUserId, resourceType, resourceId, purpose);
}
