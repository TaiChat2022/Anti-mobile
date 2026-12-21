import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { buildProfileEnv } from './profiles.mjs';

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function runSingleTurn({ agyPath, profile, prompt, model, effort, agentMode, conversationId, workspaceDir, signal, onEvent }) {
  return new Promise((resolve) => {
    if (!agyPath) {
      return resolve({ ok: false, error: 'Antigravity CLI (agy) not found' });
    }

    const args = ['-p', prompt, '--output-format', 'stream-json'];
    if (model) args.push('--model', model);
    if (effort) args.push('--effort', effort);
    if (agentMode) args.push('--mode', agentMode);
    if (conversationId) args.push('--conversation', conversationId);
    if (workspaceDir && fs.existsSync(workspaceDir)) {
      args.push('--add-dir', workspaceDir);
    }

    const cwd = workspaceDir && fs.existsSync(workspaceDir) ? workspaceDir : process.cwd();
    const child = spawn(agyPath, args, {
      env: buildProfileEnv(profile),
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const onAbort = () => {
      try { child.kill(); } catch {}
    };
    if (signal) {
      if (signal.aborted) onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    let buffer = '';
    let stderr = '';
    let sawErrorEvent = false;
    let lastError = '';

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed.type === 'error' || parsed.is_error || parsed.error) {
            sawErrorEvent = true;
            lastError = parsed.error?.message || parsed.message || parsed.error || 'Agent returned error';
          }
          onEvent(parsed);
        } catch {
          onEvent({ type: 'raw', text: trimmed });
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderr += text;
      onEvent({ type: 'stderr', text });
    });

    child.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve({ ok: false, error: err.message });
    });

    child.on('close', (code) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (buffer.trim()) {
        try {
          onEvent(JSON.parse(buffer.trim()));
        } catch {
          onEvent({ type: 'raw', text: buffer.trim() });
        }
      }
      const ok = code === 0 && !sawErrorEvent;
      resolve({
        ok,
        code,
        error: ok ? null : (lastError || stderr.trim() || `Exited with code ${code}`)
      });
    });
  });
}

export async function handleSingleStream(req, res, { agyPath, profile, body }) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  sendSse(res, 'start', { profileId: profile.id, profileName: profile.name });

  const result = await runSingleTurn({
    agyPath,
    profile,
    prompt: body.prompt,
    model: body.model,
    effort: body.effort,
    agentMode: body.agentMode,
    conversationId: body.conversationId,
    workspaceDir: body.workspaceDir,
    signal: controller.signal,
    onEvent: (evt) => sendSse(res, 'agy', { profileId: profile.id, event: evt })
  });

  sendSse(res, 'done', { profileId: profile.id, ...result });
  res.end();
}

export async function handleSequenceStream(req, res, { agyPath, profiles, body }) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  const mode = body.mode || 'failover';
  const prompts = Array.isArray(body.prompts) && body.prompts.length > 0
    ? body.prompts
    : [body.prompt || ''];

  sendSse(res, 'sequence_start', {
    mode,
    profiles: profiles.map((p) => ({ id: p.id, name: p.name })),
    promptCount: prompts.length
  });

  if (mode === 'failover') {
    let succeeded = false;
    for (let i = 0; i < profiles.length; i += 1) {
      if (controller.signal.aborted) break;
      const profile = profiles[i];
      sendSse(res, 'step_start', { index: i, total: profiles.length, profileId: profile.id, profileName: profile.name, prompt: prompts[0] });
      const resTurn = await runSingleTurn({
        agyPath,
        profile,
        prompt: prompts[0],
        model: body.model,
        effort: body.effort,
        agentMode: body.agentMode,
        workspaceDir: body.workspaceDir,
        signal: controller.signal,
        onEvent: (evt) => sendSse(res, 'agy', { index: i, profileId: profile.id, event: evt })
      });
      sendSse(res, 'step_done', { index: i, profileId: profile.id, ...resTurn });
      if (resTurn.ok) {
        succeeded = true;
        break;
      }
    }
    sendSse(res, 'sequence_done', { mode, ok: succeeded });
    return res.end();
  }

  if (mode === 'pipeline') {
    let allOk = true;
    for (let i = 0; i < prompts.length; i += 1) {
      if (controller.signal.aborted) break;
      const profile = profiles[i % profiles.length];
      sendSse(res, 'step_start', { index: i, total: prompts.length, profileId: profile.id, profileName: profile.name, prompt: prompts[i] });
      const resTurn = await runSingleTurn({
        agyPath,
        profile,
        prompt: prompts[i],
        model: body.model,
        effort: body.effort,
        agentMode: body.agentMode,
        workspaceDir: body.workspaceDir,
        signal: controller.signal,
        onEvent: (evt) => sendSse(res, 'agy', { index: i, profileId: profile.id, event: evt })
      });
      sendSse(res, 'step_done', { index: i, profileId: profile.id, ...resTurn });
      if (!resTurn.ok) allOk = false;
    }
    sendSse(res, 'sequence_done', { mode, ok: allOk });
    return res.end();
  }

  // broadcast-sequential: run the same prompt sequentially across every selected account
  let allOk = true;
  for (let i = 0; i < profiles.length; i += 1) {
    if (controller.signal.aborted) break;
    const profile = profiles[i];
    sendSse(res, 'step_start', { index: i, total: profiles.length, profileId: profile.id, profileName: profile.name, prompt: prompts[0] });
    const resTurn = await runSingleTurn({
      agyPath,
      profile,
      prompt: prompts[0],
      model: body.model,
      effort: body.effort,
      agentMode: body.agentMode,
      workspaceDir: body.workspaceDir,
      signal: controller.signal,
      onEvent: (evt) => sendSse(res, 'agy', { index: i, profileId: profile.id, event: evt })
    });
    sendSse(res, 'step_done', { index: i, profileId: profile.id, ...resTurn });
    if (!resTurn.ok) allOk = false;
  }
  sendSse(res, 'sequence_done', { mode, ok: allOk });
  return res.end();
}
