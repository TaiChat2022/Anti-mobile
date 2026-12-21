import net from 'node:net';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import httpProxy from 'http-proxy';
import { buildProfileEnv } from './profiles.mjs';

const BASE_HUB_PORT = 4410;

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function findFreePort(startPort) {
  let port = startPort;
  while (port < startPort + 200) {
    const inUse = await isPortOpen(port);
    if (!inUse) return port;
    port += 1;
  }
  throw new Error('No free local port available for Antigravity Hub');
}

async function waitForPort(port, timeoutMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

export class HubManager {
  constructor() {
    this.hubs = new Map();
    this.nextPort = BASE_HUB_PORT;
  }

  getStatus(profileId) {
    const entry = this.hubs.get(profileId);
    if (!entry) {
      return { status: 'stopped', port: null, pid: null, logs: [] };
    }
    return {
      status: entry.status,
      port: entry.port,
      pid: entry.process?.pid || null,
      startedAt: entry.startedAt,
      error: entry.error || null,
      logs: entry.logs.slice(-50)
    };
  }

  getAllStatuses() {
    const result = {};
    for (const [id] of this.hubs) {
      result[id] = this.getStatus(id);
    }
    return result;
  }

  async startHub(agyPath, profile, workspaceDir = '') {
    if (!agyPath) {
      throw new Error('Antigravity CLI (agy) binary not found. Set it in Settings.');
    }

    const existing = this.hubs.get(profile.id);
    if (existing && existing.status === 'running' && existing.port) {
      const alive = await isPortOpen(existing.port);
      if (alive) {
        return this.getStatus(profile.id);
      }
      this.hubs.delete(profile.id);
    }

    const port = await findFreePort(this.nextPort);
    this.nextPort = port + 1;
    if (this.nextPort > BASE_HUB_PORT + 150) {
      this.nextPort = BASE_HUB_PORT;
    }

    const cwd = workspaceDir && fs.existsSync(workspaceDir) ? workspaceDir : process.cwd();
    const args = ['--hub', '--hub-port', String(port)];
    if (workspaceDir && fs.existsSync(workspaceDir)) {
      args.push('--add-dir', workspaceDir);
    }

    const logs = [];
    const appendLog = (line) => {
      const text = line.toString('utf8').trim();
      if (!text) return;
      for (const l of text.split(/\r?\n/)) {
        logs.push(l);
        if (logs.length > 50) logs.shift();
      }
    };

    const child = spawn(agyPath, args, {
      env: buildProfileEnv(profile),
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const entry = {
      profileId: profile.id,
      port,
      process: child,
      status: 'starting',
      startedAt: new Date().toISOString(),
      error: null,
      logs
    };
    this.hubs.set(profile.id, entry);

    child.stdout.on('data', appendLog);
    child.stderr.on('data', appendLog);
    child.on('exit', (code) => {
      const cur = this.hubs.get(profile.id);
      if (cur && cur.process === child) {
        cur.status = 'stopped';
        if (code !== 0 && code !== null) {
          cur.error = `Hub exited with code ${code}`;
        }
      }
    });
    child.on('error', (err) => {
      entry.status = 'error';
      entry.error = err.message;
    });

    const ready = await waitForPort(port, 15000);
    if (ready && entry.status === 'starting') {
      entry.status = 'running';
    } else if (!ready && entry.status === 'starting') {
      entry.status = 'error';
      entry.error = 'Timed out waiting for Antigravity Hub to listen';
    }

    return this.getStatus(profile.id);
  }

  stopHub(profileId) {
    const entry = this.hubs.get(profileId);
    if (!entry) return false;
    try {
      entry.process?.kill();
    } catch {}
    this.hubs.delete(profileId);
    return true;
  }

  stopAll() {
    for (const [id] of this.hubs) {
      this.stopHub(id);
    }
  }
}

export function attachHubProxy(app, httpServer, hubManager, authCheck) {
  const proxy = httpProxy.createProxyServer({
    ws: true,
    changeOrigin: true,
    xfwd: true
  });

  proxy.on('proxyRes', (proxyRes) => {
    delete proxyRes.headers['x-frame-options'];
    if (proxyRes.headers['content-security-policy']) {
      proxyRes.headers['content-security-policy'] = proxyRes.headers['content-security-policy']
        .replace(/frame-ancestors\s+[^;]+;?/gi, 'frame-ancestors *;');
    }
  });

  proxy.on('error', (err, _req, res) => {
    if (res && typeof res.writeHead === 'function' && !res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Hub proxy error', details: err.message }));
    }
  });

  app.use('/hub/:profileId', (req, res) => {
    if (!authCheck(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { profileId } = req.params;
    const status = hubManager.getStatus(profileId);
    if (!status.port || status.status !== 'running') {
      return res.status(503).send(
        `<html><body style="background:#09090b;color:#e4e4e7;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
          <div style="text-align:center"><h3>Antigravity Hub (${profileId}) is ${status.status}</h3>
          <p style="color:#a1a1aa">${status.error || 'Please start or retry the hub.'}</p></div>
        </body></html>`
      );
    }

    const prefix = `/hub/${profileId}`;
    req.url = req.originalUrl.slice(prefix.length) || '/';
    proxy.web(req, res, { target: `http://127.0.0.1:${status.port}` });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    const match = req.url?.match(/^\/hub\/([^/?#]+)(\/.*)?$/);
    if (!match) return;
    if (!authCheck(req)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    const profileId = match[1];
    const status = hubManager.getStatus(profileId);
    if (!status.port || status.status !== 'running') {
      socket.destroy();
      return;
    }
    req.url = match[2] || '/';
    proxy.ws(req, socket, head, { target: `http://127.0.0.1:${status.port}` });
  });
}
