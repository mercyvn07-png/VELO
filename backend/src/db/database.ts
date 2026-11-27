import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { initSqliteSchema } from './sqliteSchema.js';

let dbInstance: DatabaseSync | null = null;
let supabaseInstance: SupabaseClient | null = null;

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) return dbInstance;
  const targetPath = customPath || env.sqliteDbPath;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  initSqliteSchema(db);
  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function setDbForTesting(db: DatabaseSync): void {
  dbInstance = db;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (env.dbMode !== 'supabase' || !env.supabaseUrl || !env.supabaseServiceRoleKey) {
    return null;
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(env.supabaseUrl, env.supabaseServiceRoleKey);
  }
  return supabaseInstance;
}
