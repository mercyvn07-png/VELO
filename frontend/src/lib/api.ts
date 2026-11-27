export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getStoredToken(): string | null {
  return localStorage.getItem('velo_token');
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem('velo_token', token);
  else localStorage.removeItem('velo_token');
}

export async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export interface OfflineSosDraft {
  id: string;
  triggeredAt: string;
  lat: number | null;
  lng: number | null;
  locationLabel: string;
  silentMode: boolean;
  notes: string;
}

const OFFLINE_SOS_KEY = 'velo_offline_sos_queue';
const OFFLINE_REPORT_KEY = 'velo_offline_report_drafts';

export function queueOfflineSos(draft: OfflineSosDraft): void {
  const existing = getOfflineSosQueue();
  existing.push(draft);
  localStorage.setItem(OFFLINE_SOS_KEY, JSON.stringify(existing));
}

export function getOfflineSosQueue(): OfflineSosDraft[] {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_SOS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function clearOfflineSosQueue(): void {
  localStorage.removeItem(OFFLINE_SOS_KEY);
}

export function saveOfflineReportDraft(draft: Record<string, unknown>): void {
  const list = getOfflineReportDrafts();
  list.push({ ...draft, savedAt: new Date().toISOString() });
  localStorage.setItem(OFFLINE_REPORT_KEY, JSON.stringify(list));
}

export function getOfflineReportDrafts(): Array<Record<string, unknown>> {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_REPORT_KEY) || '[]');
  } catch {
    return [];
  }
}

export function clearOfflineReportDrafts(): void {
  localStorage.removeItem(OFFLINE_REPORT_KEY);
}
