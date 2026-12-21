import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RUNTIME_BASE = typeof __dirname !== 'undefined'
  ? __dirname
  : path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(RUNTIME_BASE, '..');
const RUNTIME_DIR = process.pkg ? path.dirname(process.execPath) : ROOT_DIR;
export const DATA_DIR = path.join(RUNTIME_DIR, 'data');
export const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

const DEFAULT_CONFIG = {
  port: Number(process.env.PORT) || 4500,
  pin: process.env.ANTI_PIN || '',
  agyPath: process.env.AGY_PATH || '',
  profilesDir: process.env.ANTI_PROFILES_DIR || '',
  defaultWorkspace: process.env.ANTI_WORKSPACE || '',
  customProfiles: []
};

export function generatePin() {
  return String(crypto.randomInt(100000, 1000000));
}

export function loadConfig() {
  let loaded = { ...DEFAULT_CONFIG };
  let existed = false;
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      existed = true;
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      loaded = {
        ...DEFAULT_CONFIG,
        ...parsed,
        customProfiles: Array.isArray(parsed.customProfiles) ? parsed.customProfiles : []
      };
    }
  } catch (err) {
    console.warn('[config] Failed to read config.json, using defaults:', err.message);
  }

  // Always enforce a generated 6-digit PIN unless explicitly configured
  if (!loaded.pin || !String(loaded.pin).trim()) {
    loaded.pin = generatePin();
    saveConfig(loaded);
  } else if (!existed) {
    saveConfig(loaded);
  }

  return loaded;
}

export function saveConfig(nextConfig) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const merged = {
    ...DEFAULT_CONFIG,
    ...nextConfig,
    customProfiles: Array.isArray(nextConfig.customProfiles) ? nextConfig.customProfiles : []
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

export function findAgyBinary(configuredPath = '') {
  const candidates = [];
  if (process.env.AGY_PATH) candidates.push(process.env.AGY_PATH);
  if (configuredPath) candidates.push(configuredPath);

  const isWin = process.platform === 'win32';
  const binName = isWin ? 'agy.exe' : 'agy';
  candidates.push(path.join(os.homedir(), '.gemini', 'bin', binName));

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  try {
    const cmd = isWin ? 'where' : 'which';
    const out = execFileSync(cmd, [binName], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const first = out.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  } catch {
    // Not on PATH
  }

  return null;
}

export function getLanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const ifaceList of Object.values(interfaces)) {
    if (!ifaceList) continue;
    for (const iface of ifaceList) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${port}`);
      }
    }
  }
  if (urls.length === 0) {
    urls.push(`http://127.0.0.1:${port}`);
  }
  return urls;
}
