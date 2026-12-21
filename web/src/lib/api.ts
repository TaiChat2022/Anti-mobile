const SERVER_URL_KEY = 'anti_mobile_server_url';
const TOKEN_STORAGE_KEY = 'anti_mobile_token';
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

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setStoredToken(token: string): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function apiUrl(path: string, includeTokenQuery = false): string {
  const base = getServerUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  let full = base ? `${base}${cleanPath}` : cleanPath;

  if (includeTokenQuery) {
    const token = getStoredToken();
    if (token) {
      const sep = full.includes('?') ? '&' : '?';
      full = `${full}${sep}token=${encodeURIComponent(token)}`;
    }
  }
  return full;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = getStoredToken();
  if (token && !headers.has('authorization')) {
    headers.set('authorization', `Bearer ${token}`);
  }
  const res = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: 'include'
  });

  if (res.status === 401 && !path.startsWith('/api/auth/verify')) {
    setStoredToken('');
  }
  return res;
}
