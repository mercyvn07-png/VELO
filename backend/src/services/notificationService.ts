import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { emitToUser } from './realtime.js';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  category: string;
  severity?: 'info' | 'warning' | 'alert' | 'critical' | 'success';
  channel?: 'in_app' | 'email_simulated' | 'sms_simulated' | 'push_simulated';
  relatedEntityType?: string;
  relatedEntityId?: string;
}

export function dispatchNotification(input: CreateNotificationInput): {
  id: string;
  channelStatus: string;
} {
  const db = getDb();
  const id = uuidv4();
  const severity = input.severity || 'info';
  const channel = input.channel || 'in_app';

  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, severity, channel, related_entity_type, related_entity_id, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    id,
    input.userId,
    input.title,
    input.message,
    input.category,
    severity,
    channel,
    input.relatedEntityType || null,
    input.relatedEntityId || null
  );

  emitToUser(input.userId, 'notification', {
    id,
    title: input.title,
    message: input.message,
    category: input.category,
    severity,
    channel,
    relatedEntityType: input.relatedEntityType,
    relatedEntityId: input.relatedEntityId,
    createdAt: new Date().toISOString(),
  });

  const channelStatus =
    env.smsApiKey || env.smtpHost
      ? 'dispatched_via_configured_provider'
      : 'in_app_delivered_external_simulated';

  return { id, channelStatus };
}
