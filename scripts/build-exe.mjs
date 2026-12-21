import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const WEB_DIST = path.join(ROOT_DIR, 'web', 'dist');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function collectFiles(dir, baseDir = dir, map = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, baseDir, map);
    } else {
      const rel = '/' + path.relative(baseDir, full).replace(/\\/g, '/');
      const ext = path.extname(entry.name).toLowerCase();
      map[rel] = {
        mime: MIME_TYPES[ext] || 'application/octet-stream',
        data: fs.readFileSync(full).toString('base64')
      };
    }
  }
  return map;
}

if (!fs.existsSync(path.join(WEB_DIST, 'index.html'))) {
  console.error('Error: web/dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(DIST_DIR, { recursive: true });
const embeddedMap = collectFiles(WEB_DIST);
const bundleOut = path.join(DIST_DIR, 'anti-mobile-server.cjs');

const embedPlugin = {
  name: 'embed-web-assets',
  setup(build) {
    build.onResolve({ filter: /embeddedWeb\.mjs$/ }, () => ({
      path: 'virtual:embedded-web',
      namespace: 'embedded-web'
    }));
    build.onLoad({ filter: /.*/, namespace: 'embedded-web' }, () => ({
      contents: `export const EMBEDDED_WEB = ${JSON.stringify(embeddedMap)};`,
      loader: 'js'
    }));
  }
};

await esbuild.build({
  entryPoints: [path.join(ROOT_DIR, 'server', 'index.mjs')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: bundleOut,
  plugins: [embedPlugin]
});

console.log(`[build-exe] Bundled server + ${Object.keys(embeddedMap).length} web assets -> ${bundleOut}`);

if (process.argv.includes('--pkg')) {
  const exeOut = path.join(DIST_DIR, 'Anti-Mobile-Windows-x64.exe');
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  console.log('[build-exe] Packaging standalone Windows .exe via @yao-pkg/pkg...');
  execFileSync(
    npxCmd,
    ['--yes', '@yao-pkg/pkg', bundleOut, '--targets', 'node22-win-x64', '--output', exeOut],
    { cwd: ROOT_DIR, stdio: 'inherit', shell: process.platform === 'win32' }
  );
  console.log(`[build-exe] Created ${exeOut}`);
}
