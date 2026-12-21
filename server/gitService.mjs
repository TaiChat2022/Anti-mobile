import { execFile } from 'node:child_process';
import fs from 'node:fs';

function runGit(cwd, args) {
  return new Promise((resolve, reject) => {
    if (!cwd || !fs.existsSync(cwd)) {
      return reject(new Error('Workspace directory not found'));
    }
    execFile(
      'git',
      args,
      { cwd, windowsHide: true, maxBuffer: 5 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error((stderr || err.message || 'Git command failed').trim()));
        }
        resolve(stdout);
      }
    );
  });
}

export async function getGitStatus(cwd) {
  try {
    await runGit(cwd, ['rev-parse', '--is-inside-work-tree']);
  } catch {
    return { isRepo: false, branch: '', files: [] };
  }

  let branch = '';
  try {
    branch = (await runGit(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
  } catch {
    branch = 'HEAD';
  }

  const raw = await runGit(cwd, ['status', '--porcelain=v1']);
  const files = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const indexStatus = line[0];
    const worktreeStatus = line[1];
    const filePath = line.slice(3).trim().replace(/^"(.*)"$/, '$1');
    let status = 'modified';
    if (indexStatus === '?' && worktreeStatus === '?') status = 'untracked';
    else if (indexStatus === 'A' || worktreeStatus === 'A') status = 'added';
    else if (indexStatus === 'D' || worktreeStatus === 'D') status = 'deleted';
    else if (indexStatus === 'R') status = 'renamed';

    files.push({
      path: filePath,
      indexStatus,
      worktreeStatus,
      staged: indexStatus !== ' ' && indexStatus !== '?',
      status
    });
  }

  return { isRepo: true, branch, files };
}

export async function getGitDiff(cwd, filePath = '') {
  const args = filePath ? ['diff', 'HEAD', '--', filePath] : ['diff', 'HEAD'];
  try {
    const out = await runGit(cwd, args);
    if (out.trim()) return out;
  } catch {
    // Fallback for untracked or initial commit
  }
  const unstaged = await runGit(cwd, filePath ? ['diff', '--', filePath] : ['diff']);
  return unstaged || '(Không có diff hoặc file mới chưa stage)';
}

export async function stageFile(cwd, filePath) {
  if (!filePath || filePath === '.') {
    await runGit(cwd, ['add', '-A']);
  } else {
    await runGit(cwd, ['add', '--', filePath]);
  }
}

export async function unstageFile(cwd, filePath) {
  await runGit(cwd, ['reset', 'HEAD', '--', filePath]);
}

export async function discardFile(cwd, filePath) {
  await runGit(cwd, ['checkout', '--', filePath]);
}

export async function commitChanges(cwd, message) {
  const msg = String(message || '').trim();
  if (!msg) throw new Error('Commit message is required');
  return await runGit(cwd, ['commit', '-m', msg]);
}
