import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import QRCode from 'qrcode';
import { ROOT_DIR, loadConfig, saveConfig, generatePin, findAgyBinary, getLanUrls } from './config.mjs';
import { listProfiles, runAgyCommand } from './profiles.mjs';
import { HubManager, attachHubProxy } from './hubManager.mjs';
import { handleSingleStream, handleSequenceStream } from './streamRunner.mjs';
import {
  getGitStatus,
  getGitDiff,
  stageFile,
  unstageFile,
  discardFile,
  commitChanges
} from './gitService.mjs';
import { TunnelManager } from './tunnel.mjs';
import {
  createAuthCheck,
  isPinEnabled,
  requireAuthMiddleware,
  verifyPinTimingSafe,
  getClientIp,
  checkRateLimit,
  recordFailedAttempt,
  clearFailedAttempts,
  issueSessionToken,
  listDevices,
  revokeDevice,
  revokeAllDevices
} from './auth.mjs';
import { EMBEDDED_WEB } from './embeddedWeb.mjs';

let currentConfig = loadConfig();
const hubManager = new HubManager();
const tunnelManager = new TunnelManager();
const authCheck = createAuthCheck(() => currentConfig);
const requireAuth = requireAuthMiddleware(authCheck);

const ALLOWED_ORIGIN_PATTERNS = [
  /^capacitor:\/\/localhost$/i,
  /^ionic:\/\/localhost$/i,
  /^http:\/\/localhost(:\d+)?$/i,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/i,
  /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^http:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
  /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i
];

const app = express();
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin))) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by Anti-Mobile CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));

// Public health check
app.get('/api/health', (req, res) => {
  const agyPath = findAgyBinary(currentConfig.agyPath);
  res.json({
    ok: true,
    version: '1.0.0',
    pinRequired: isPinEnabled(currentConfig),
    authenticated: authCheck(req),
    agyDetected: Boolean(agyPath),
    agyPath: agyPath || null
  });
});

// Verify PIN with rate limiting, timing-safe check, and per-device session token
app.post('/api/auth/verify', (req, res) => {
  if (!isPinEnabled(currentConfig)) {
    return res.json({ ok: true, token: '' });
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return res.status(429).json({
      ok: false,
      error: `Quá nhiều lần nhập sai. Thử lại sau ${limit.retryAfterSec} giây.`,
      retryAfterSec: limit.retryAfterSec
    });
  }

  const { pin } = req.body || {};
  if (verifyPinTimingSafe(pin, currentConfig.pin)) {
    clearFailedAttempts(ip);
    const { token, device } = issueSessionToken(req);
    res.setHeader(
      'Set-Cookie',
      `anti_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`
    );
    return res.json({ ok: true, token, device });
  }

  const attempt = recordFailedAttempt(ip);
  if (attempt.locked) {
    return res.status(429).json({
      ok: false,
      error: `Nhập sai 5 lần. Đã khóa IP trong 15 phút.`,
      retryAfterSec: attempt.retryAfterSec
    });
  }
  return res.status(401).json({
    ok: false,
    error: `Mã PIN không đúng (còn ${attempt.remaining} lần thử)`
  });
});

// Paired device management & PIN rotation
app.get('/api/auth/devices', requireAuth, (_req, res) => {
  res.json({ devices: listDevices() });
});

app.delete('/api/auth/devices/:id', requireAuth, (req, res) => {
  const revoked = revokeDevice(req.params.id);
  res.json({ revoked });
});

app.post('/api/auth/revoke-all', requireAuth, (_req, res) => {
  revokeAllDevices();
  res.json({ ok: true });
});

app.post('/api/auth/rotate-pin', requireAuth, (_req, res) => {
  const nextPin = generatePin();
  currentConfig = saveConfig({ ...currentConfig, pin: nextPin });
  res.json({ ok: true, pin: nextPin });
});

// Config endpoints
app.get('/api/config', requireAuth, (_req, res) => {
  const agyPath = findAgyBinary(currentConfig.agyPath);
  res.json({
    ...currentConfig,
    detectedAgyPath: agyPath
  });
});

app.put('/api/config', requireAuth, (req, res) => {
  const body = req.body || {};
  const next = {
    ...currentConfig,
    profilesDir: typeof body.profilesDir === 'string' ? body.profilesDir.trim() : currentConfig.profilesDir,
    defaultWorkspace: typeof body.defaultWorkspace === 'string' ? body.defaultWorkspace.trim() : currentConfig.defaultWorkspace,
    agyPath: typeof body.agyPath === 'string' ? body.agyPath.trim() : currentConfig.agyPath,
    pin: typeof body.pin === 'string' ? (body.pin.trim() || 'none') : currentConfig.pin,
    customProfiles: Array.isArray(body.customProfiles) ? body.customProfiles : currentConfig.customProfiles
  };
  currentConfig = saveConfig(next);
  res.json(currentConfig);
});

// QR & LAN URLs
app.get('/api/qr', requireAuth, async (_req, res) => {
  const urls = getLanUrls(currentConfig.port);
  const primaryUrl = urls[0];
  try {
    const qrDataUrl = await QRCode.toDataURL(primaryUrl, { width: 280, margin: 2 });
    res.json({ urls, primaryUrl, qrDataUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Profiles
app.get('/api/profiles', requireAuth, (_req, res) => {
  const profiles = listProfiles(currentConfig);
  const statuses = hubManager.getAllStatuses();
  res.json({
    profiles: profiles.map((p) => ({
      ...p,
      hub: statuses[p.id] || { status: 'stopped', port: null, pid: null, logs: [] }
    }))
  });
});

function resolveProfile(profileId) {
  return listProfiles(currentConfig).find((p) => p.id === profileId);
}

// Hub lifecycle
app.post('/api/profiles/:id/hub/start', requireAuth, async (req, res) => {
  const profile = resolveProfile(req.params.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const agyPath = findAgyBinary(currentConfig.agyPath);
  const workspaceDir = req.body?.workspaceDir || currentConfig.defaultWorkspace || '';
  try {
    const hub = await hubManager.startHub(agyPath, profile, workspaceDir);
    res.json({ profileId: profile.id, hub });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/profiles/:id/hub/stop', requireAuth, (req, res) => {
  const stopped = hubManager.stopHub(req.params.id);
  res.json({ stopped });
});

// Models, Usage, Conversations
app.get('/api/profiles/:id/models', requireAuth, async (req, res) => {
  const profile = resolveProfile(req.params.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const agyPath = findAgyBinary(currentConfig.agyPath);
  try {
    const { stdout } = await runAgyCommand(agyPath, ['models'], { profile, timeoutMs: 15000 });
    const models = [];
    for (const line of stdout.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('Fetching')) continue;
      const parts = trimmed.split(/\t+/);
      if (parts.length >= 2) {
        models.push({ id: parts[0].trim(), label: parts[1].trim() });
      }
    }
    res.json({ models });
  } catch (err) {
    res.status(500).json({ error: err.message, models: [] });
  }
});

app.get('/api/profiles/:id/usage', requireAuth, async (req, res) => {
  const profile = resolveProfile(req.params.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const agyPath = findAgyBinary(currentConfig.agyPath);
  try {
    const { stdout, stderr } = await runAgyCommand(agyPath, ['usage'], { profile, timeoutMs: 15000 });
    res.json({ output: (stdout || stderr).trim() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profiles/:id/conversations', requireAuth, async (req, res) => {
  const profile = resolveProfile(req.params.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const agyPath = findAgyBinary(currentConfig.agyPath);
  try {
    const { stdout, stderr } = await runAgyCommand(agyPath, ['conversations', 'list'], { profile, timeoutMs: 15000 });
    res.json({ output: (stdout || stderr).trim() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Single-account streaming chat
app.post('/api/profiles/:id/chat/stream', requireAuth, async (req, res) => {
  const profile = resolveProfile(req.params.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });
  const prompt = req.body?.prompt;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt is required' });
  }

  const agyPath = findAgyBinary(currentConfig.agyPath);
  await handleSingleStream(req, res, {
    agyPath,
    profile,
    body: {
      ...req.body,
      workspaceDir: req.body.workspaceDir || currentConfig.defaultWorkspace || ''
    }
  });
});

// Multi-Anti Sequential runner
app.post('/api/sequence/run', requireAuth, async (req, res) => {
  const profileIds = Array.isArray(req.body?.profileIds) ? req.body.profileIds : [];
  const allProfiles = listProfiles(currentConfig);
  const selected = profileIds
    .map((id) => allProfiles.find((p) => p.id === id))
    .filter(Boolean);

  if (selected.length === 0) {
    return res.status(400).json({ error: 'At least one valid profileId is required' });
  }

  const agyPath = findAgyBinary(currentConfig.agyPath);
  await handleSequenceStream(req, res, {
    agyPath,
    profiles: selected,
    body: {
      ...req.body,
      workspaceDir: req.body.workspaceDir || currentConfig.defaultWorkspace || ''
    }
  });
});

// Safe read-only Workspace File Browser
function resolveSafeWorkspacePath(relPath = '') {
  const baseDir = path.resolve(currentConfig.defaultWorkspace || ROOT_DIR);
  const cleaned = String(relPath || '').replace(/^[/\\]+/, '');
  const target = path.resolve(baseDir, cleaned);
  if (target !== baseDir && !target.startsWith(baseDir + path.sep)) {
    return null;
  }
  return { baseDir, target };
}

app.get('/api/files/list', requireAuth, (req, res) => {
  const resolved = resolveSafeWorkspacePath(req.query?.path || '');
  if (!resolved) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  const { baseDir, target } = resolved;
  if (!fs.existsSync(target)) {
    return res.status(404).json({ error: 'Directory not found' });
  }
  try {
    const items = fs.readdirSync(target, { withFileTypes: true })
      .filter((d) => d.name !== 'node_modules' && d.name !== '.git')
      .map((d) => {
        const full = path.join(target, d.name);
        let size = 0;
        let mtime = '';
        try {
          const st = fs.statSync(full);
          size = st.size;
          mtime = st.mtime.toISOString();
        } catch {}
        return {
          name: d.name,
          path: path.relative(baseDir, full).replace(/\\/g, '/'),
          isDir: d.isDirectory(),
          size,
          mtime
        };
      })
      .sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      });

    return res.json({
      baseDir,
      currentPath: path.relative(baseDir, target).replace(/\\/g, '/'),
      entries: items
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/files/read', requireAuth, (req, res) => {
  const resolved = resolveSafeWorkspacePath(req.query?.path || '');
  if (!resolved) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  const { baseDir, target } = resolved;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    return res.status(404).json({ error: 'File not found' });
  }
  try {
    const stat = fs.statSync(target);
    const MAX_BYTES = 250 * 1024;
    if (stat.size > MAX_BYTES) {
      return res.status(413).json({ error: `File too large (${stat.size} bytes, max 250 KB)` });
    }
    const content = fs.readFileSync(target, 'utf8');
    return res.json({
      path: path.relative(baseDir, target).replace(/\\/g, '/'),
      size: stat.size,
      content
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Git endpoints for Workspace
app.get('/api/git/status', requireAuth, async (_req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    res.json(await getGitStatus(cwd));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/git/diff', requireAuth, async (req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    const diff = await getGitDiff(cwd, String(req.query?.path || ''));
    res.json({ diff });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/git/stage', requireAuth, async (req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    await stageFile(cwd, req.body?.path || '.');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/git/unstage', requireAuth, async (req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    await unstageFile(cwd, req.body?.path);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/git/discard', requireAuth, async (req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    await discardFile(cwd, req.body?.path);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/git/commit', requireAuth, async (req, res) => {
  const cwd = currentConfig.defaultWorkspace || ROOT_DIR;
  try {
    const output = await commitChanges(cwd, req.body?.message);
    res.json({ ok: true, output });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Interactive PC Folder Picker
app.get('/api/fs/dirs', requireAuth, (req, res) => {
  const rawPath = String(req.query?.path || '').trim();
  if (!rawPath) {
    if (process.platform === 'win32') {
      const drives = [];
      for (let code = 67; code <= 90; code += 1) {
        const drv = `${String.fromCharCode(code)}:\\`;
        if (fs.existsSync(drv)) {
          drives.push({ name: drv, path: drv });
        }
      }
      return res.json({ currentPath: '', parentPath: '', dirs: drives });
    }
    return res.json({
      currentPath: os.homedir(),
      parentPath: path.dirname(os.homedir()),
      dirs: [{ name: '/', path: '/' }, { name: 'Home', path: os.homedir() }]
    });
  }

  const target = path.resolve(rawPath);
  if (!fs.existsSync(target)) {
    return res.status(404).json({ error: 'Folder not found' });
  }
  try {
    const dirs = fs.readdirSync(target, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('$') && d.name !== 'System Volume Information')
      .map((d) => ({ name: d.name, path: path.join(target, d.name) }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    const parsed = path.parse(target);
    const parentPath = target === parsed.root ? '' : path.dirname(target);
    return res.json({ currentPath: target, parentPath, dirs });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Cloudflare Tunnel (HTTPS remote access without Tailscale)
app.get('/api/tunnel/status', requireAuth, (_req, res) => {
  res.json(tunnelManager.getStatus());
});

app.post('/api/tunnel/start', requireAuth, async (_req, res) => {
  const status = await tunnelManager.start(currentConfig.port || 4500);
  res.json(status);
});

app.post('/api/tunnel/stop', requireAuth, (_req, res) => {
  res.json(tunnelManager.stop());
});

const httpServer = http.createServer(app);
attachHubProxy(app, httpServer, hubManager, authCheck);

// Serve built PWA frontend (disk first, then embedded bundle for standalone .exe)
const webDistDir = path.join(ROOT_DIR, 'web', 'dist');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/hub')) return next();
    res.sendFile(path.join(webDistDir, 'index.html'));
  });
} else if (EMBEDDED_WEB) {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/hub')) return next();
    const reqPath = req.path === '/' ? '/index.html' : req.path;
    const asset = EMBEDDED_WEB[reqPath] || EMBEDDED_WEB['/index.html'];
    if (!asset) return next();
    res.setHeader('Content-Type', asset.mime);
    return res.send(Buffer.from(asset.data, 'base64'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send('Anti-Mobile server is running. Build the web app with `npm run build` or run `npm run dev`.');
  });
}

const port = currentConfig.port || 4500;
httpServer.listen(port, '0.0.0.0', async () => {
  const urls = getLanUrls(port);
  const agyPath = findAgyBinary(currentConfig.agyPath);

  console.log('\n==================================================');
  console.log('  Anti-Mobile Bridge Server (Android & iOS PWA)');
  console.log('==================================================');
  console.log(`  Local:    http://127.0.0.1:${port}`);
  for (const url of urls) {
    console.log(`  Mobile:   ${url}`);
  }
  console.log(`  PIN:      ${isPinEnabled(currentConfig) ? currentConfig.pin : 'Disabled (open on LAN)'}`);
  console.log(`  agy CLI:  ${agyPath || 'Not found (configure in Settings)'}`);
  console.log(`  Profiles: ${currentConfig.profilesDir || '(Default account only)'}`);
  console.log('--------------------------------------------------');
  try {
    const asciiQr = await QRCode.toString(urls[0], { type: 'terminal', small: true });
    console.log(asciiQr);
  } catch {}
  console.log('  Scan the QR code above with your phone camera!\n');
});

function shutdown() {
  console.log('\n[server] Stopping all Antigravity Hub & Tunnel processes...');
  tunnelManager.stop();
  hubManager.stopAll();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
