import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PROFILE_COLORS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#10b981',
  '#f59e0b', '#06b6d4', '#6366f1', '#ef4444'
];

function naturalCompare(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function listProfiles(config) {
  const profiles = [
    {
      id: 'default',
      name: 'Default Account',
      profileDir: null,
      source: 'system',
      color: PROFILE_COLORS[0]
    }
  ];

  const seenIds = new Set(['default']);

  if (config.profilesDir && fs.existsSync(config.profilesDir)) {
    try {
      const entries = fs.readdirSync(config.profilesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort(naturalCompare);

      for (const dirName of entries) {
        const fullPath = path.join(config.profilesDir, dirName);
        const hasGemini = fs.existsSync(path.join(fullPath, '.gemini'));
        const looksLikeProfile = /^profile/i.test(dirName);
        if (!hasGemini && !looksLikeProfile) continue;

        const id = dirName.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
        if (seenIds.has(id)) continue;
        seenIds.add(id);

        profiles.push({
          id,
          name: dirName,
          profileDir: fullPath,
          source: 'discovered',
          color: PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]
        });
      }
    } catch (err) {
      console.warn('[profiles] Failed scanning profilesDir:', err.message);
    }
  }

  if (Array.isArray(config.customProfiles)) {
    for (const custom of config.customProfiles) {
      if (!custom || !custom.id) continue;
      const existingIdx = profiles.findIndex((p) => p.id === custom.id);
      if (existingIdx >= 0) {
        profiles[existingIdx] = {
          ...profiles[existingIdx],
          name: custom.name || profiles[existingIdx].name,
          profileDir: custom.profileDir ?? profiles[existingIdx].profileDir,
          color: custom.color || profiles[existingIdx].color
        };
      } else {
        profiles.push({
          id: custom.id,
          name: custom.name || custom.id,
          profileDir: custom.profileDir || null,
          source: 'custom',
          color: custom.color || PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]
        });
      }
    }
  }

  return profiles;
}

export function buildProfileEnv(profile) {
  const env = { ...process.env };
  if (profile?.profileDir) {
    env.USERPROFILE = profile.profileDir;
    env.HOME = profile.profileDir;
  }
  return env;
}

export function runAgyCommand(agyPath, args, { profile, cwd, timeoutMs = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!agyPath) {
      return reject(new Error('Antigravity CLI (agy) not found'));
    }

    const workDir = cwd && fs.existsSync(cwd) ? cwd : process.cwd();
    const child = spawn(agyPath, args, {
      env: buildProfileEnv(profile),
      cwd: workDir,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { child.kill(); } catch {}
        reject(new Error(`Command timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ code, stdout, stderr });
      }
    });
  });
}
