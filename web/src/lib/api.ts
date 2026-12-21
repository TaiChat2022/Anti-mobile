import { Browser } from '@capacitor/browser';

const SERVER_URL_KEY = 'anti_mobile_server_url';
const PIN_STORAGE_KEY = 'anti_mobile_pin';
const RECENT_SERVERS_KEY = 'anti_mobile_recent_servers';

export function getRecentServers(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SERVERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addRecentServer(url: string): void {
  const normalized = normalizeServerUrl(url);
  if (!normalized) return;
  const next = [normalized, ...getRecentServers().filter((u) => u !== normalized)].slice(0, 5);
  localStorage.setItem(RECENT_SERVERS_KEY, JSON.stringify(next));
}

export function isNativeApp(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap && typeof cap.isNativePlatform === 'function') {
    return Boolean(cap.isNativePlatform());
  }
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'ionic:';
}

export function normalizeServerUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

export function getServerUrl(): string {
  return localStorage.getItem(SERVER_URL_KEY) || '';
}

export function setServerUrl(url: string): void {
  const normalized = normalizeServerUrl(url);
  if (normalized) {
    localStorage.setItem(SERVER_URL_KEY, normalized);
  } else {
    localStorage.removeItem(SERVER_URL_KEY);
  }
}

export function getStoredPin(): string {
  return localStorage.getItem(PIN_STORAGE_KEY) || '';
}

export function setStoredPin(pin: string): void {
  if (pin && pin !== 'none') {
    localStorage.setItem(PIN_STORAGE_KEY, pin);
  } else {
    localStorage.removeItem(PIN_STORAGE_KEY);
  }
}

export function apiUrl(path: string, includePinQuery = false): string {
  const base = getServerUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  let full = base ? `${base}${cleanPath}` : cleanPath;

  if (includePinQuery) {
    const pin = getStoredPin();
    if (pin) {
      const sep = full.includes('?') ? '&' : '?';
      full = `${full}${sep}pin=${encodeURIComponent(pin)}`;
    }
  }
  return full;
}

export async function openDirectAntigravity(authUserIndex = 0, customUrl = ''): Promise<void> {
  const baseUrl = customUrl.trim() || 'https://antigravity.google';
  const url = !customUrl.trim() && authUserIndex > 0
    ? `${baseUrl}/?authuser=${authUserIndex}`
    : baseUrl;

  if (isNativeApp()) {
    try {
      await Browser.open({ url, presentationStyle: 'fullscreen' });
      return;
    } catch {
      // fallback to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const pin = getStoredPin();
  if (pin && !headers.has('x-anti-pin')) {
    headers.set('x-anti-pin', pin);
  }
  return fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: 'include'
  });
}
