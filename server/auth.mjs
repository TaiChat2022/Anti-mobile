import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from './config.mjs';

const SESSIONS_PATH = path.join(DATA_DIR, 'sessions.json');
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

const failedAttempts = new Map();

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function loadSessions() {
  try {
    if (fs.existsSync(SESSIONS_PATH)) {
      const raw = fs.readFileSync(SESSIONS_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore corrupted sessions
  }
  return [];
}

function saveSessions(sessions) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify(sessions, null, 2), 'utf8');
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function isPinEnabled(config) {
  return Boolean(config.pin && config.pin !== 'none');
}

export function verifyPinTimingSafe(inputPin, expectedPin) {
  const a = Buffer.from(String(inputPin || ''), 'utf8');
  const b = Buffer.from(String(expectedPin || ''), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(ip) {
  const entry = failedAttempts.get(ip);
  if (!entry) return { allowed: true, retryAfterSec: 0 };
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockedUntil - Date.now()) / 1000)
    };
  }
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    failedAttempts.delete(ip);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAttempt(ip) {
  const cur = failedAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  const nextCount = cur.count + 1;
  if (nextCount >= MAX_ATTEMPTS) {
    failedAttempts.set(ip, { count: nextCount, lockedUntil: Date.now() + LOCKOUT_MS });
    return { locked: true, remaining: 0, retryAfterSec: Math.ceil(LOCKOUT_MS / 1000) };
  }
  failedAttempts.set(ip, { count: nextCount, lockedUntil: 0 });
  return { locked: false, remaining: MAX_ATTEMPTS - nextCount, retryAfterSec: 0 };
}

export function clearFailedAttempts(ip) {
  failedAttempts.delete(ip);
}

export function issueSessionToken(req) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const device = {
    id: crypto.randomUUID(),
    tokenHash,
    userAgent: String(req.headers['user-agent'] || 'Unknown Device').slice(0, 140),
    ip: getClientIp(req),
    pairedAt: now,
    lastSeen: now
  };
  const sessions = loadSessions();
  sessions.push(device);
  saveSessions(sessions);
  return {
    token,
    device: {
      id: device.id,
      userAgent: device.userAgent,
      ip: device.ip,
      pairedAt: device.pairedAt,
      lastSeen: device.lastSeen
    }
  };
}

export function extractTokenFromReq(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }

  const headerToken = req.headers['x-anti-token'];
  if (typeof headerToken === 'string' && headerToken) return headerToken.trim();

  if (req.query?.token) return String(req.query.token).trim();

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const urlToken = urlObj.searchParams.get('token');
    if (urlToken) return urlToken.trim();
  } catch {}

  const cookies = parseCookies(req.headers.cookie || '');
  if (cookies.anti_session) return cookies.anti_session;

  return '';
}

export function createAuthCheck(getConfig) {
  return (req) => {
    const cfg = getConfig();
    if (!isPinEnabled(cfg)) return true;

    const token = extractTokenFromReq(req);
    if (!token) return false;

    const tokenHash = hashToken(token);
    const sessions = loadSessions();
    const match = sessions.find((s) => s.tokenHash === tokenHash);
    if (!match) return false;

    match.lastSeen = new Date().toISOString();
    try {
      saveSessions(sessions);
    } catch {}
    return true;
  };
}

export function requireAuthMiddleware(authCheck) {
  return (req, res, next) => {
    if (authCheck(req)) return next();
    return res.status(401).json({ error: 'Unauthorized: Pairing required' });
  };
}

export function listDevices() {
  return loadSessions().map(({ id, userAgent, ip, pairedAt, lastSeen }) => ({
    id,
    userAgent,
    ip,
    pairedAt,
    lastSeen
  }));
}

export function revokeDevice(id) {
  const sessions = loadSessions();
  const next = sessions.filter((s) => s.id !== id);
  if (next.length === sessions.length) return false;
  saveSessions(next);
  return true;
}

export function revokeAllDevices() {
  saveSessions([]);
}
