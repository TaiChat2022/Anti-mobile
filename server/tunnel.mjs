import { spawn } from 'node:child_process';

export class TunnelManager {
  constructor() {
    this.process = null;
    this.status = 'stopped';
    this.url = '';
    this.error = '';
  }

  getStatus() {
    return {
      status: this.status,
      url: this.url,
      error: this.error
    };
  }

  async start(port) {
    if (this.process && (this.status === 'running' || this.status === 'starting')) {
      return this.getStatus();
    }

    this.status = 'starting';
    this.url = '';
    this.error = '';

    const bin = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
    const child = spawn(bin, ['tunnel', '--url', `http://127.0.0.1:${port}`], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    this.process = child;

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve(this.getStatus());
        }
      };

      const timer = setTimeout(() => {
        if (this.status === 'starting') {
          this.error = 'Đang chờ Cloudflare cấp URL...';
        }
        done();
      }, 10000);

      const handleChunk = (chunk) => {
        const text = chunk.toString('utf8');
        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match) {
          this.url = match[0];
          this.status = 'running';
          clearTimeout(timer);
          done();
        }
      };

      child.stdout.on('data', handleChunk);
      child.stderr.on('data', handleChunk);

      child.on('error', (err) => {
        clearTimeout(timer);
        this.status = 'error';
        this.error = err.code === 'ENOENT'
          ? 'Chưa cài cloudflared trên máy tính (tải tại developers.cloudflare.com)'
          : err.message;
        this.process = null;
        done();
      });

      child.on('exit', () => {
        clearTimeout(timer);
        if (this.process === child) {
          this.status = 'stopped';
          this.url = '';
          this.process = null;
        }
        done();
      });
    });
  }

  stop() {
    if (this.process) {
      try {
        this.process.kill();
      } catch {}
      this.process = null;
    }
    this.status = 'stopped';
    this.url = '';
    this.error = '';
    return this.getStatus();
  }
}
