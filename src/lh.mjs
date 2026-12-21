import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TIMEOUT_MS = 60_000;
const LOST = /fetch failed|econnrefused|econnreset|enotfound|etimedout|eai_again|socket hang up/i;

export class LhError extends Error {
  constructor(message, { retry = false } = {}) {
    super(message);
    this.retry = retry;
  }
}

const lastLine = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .findLast(Boolean);

// npm installs `lh` on Windows as lh.cmd, which only a shell runs; a shell would read titles and
// comments as syntax. The script it starts is run directly instead.
export function windowsScript(searchPath, read = (file) => fs.readFileSync(file, 'utf8')) {
  for (const dir of searchPath.split(';').filter(Boolean)) {
    try {
      const script = /%dp0%\\([^"]+\.[cm]?js)"/i.exec(read(path.win32.join(dir, 'lh.cmd')))?.[1];
      if (script) return path.win32.join(dir, script);
    } catch {
      continue;
    }
  }
  return null;
}

function programFor(env) {
  if (env.LH_BIN) return [env.LH_BIN];
  if (process.platform !== 'win32') return ['lh'];
  const script = windowsScript(env.PATH ?? env.Path ?? '');
  return script ? [process.execPath, script] : ['lh.exe'];
}

export function lh(args, env = process.env) {
  const [program, ...before] = programFor(env);
  return new Promise((resolve, reject) => {
    const child = spawn(program, [...before, ...args], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: TIMEOUT_MS,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', (error) =>
      reject(
        error.code === 'ENOENT'
          ? new LhError('lh is not installed; install the LobeHub CLI and sign in with lh login')
          : error,
      ),
    );
    child.on('close', (code, signal) => {
      if (code === 0) return resolve(stdout);
      const text = `${stdout}\n${stderr}`;
      const why = signal
        ? `lh ${args.slice(0, 2).join(' ')} did not answer within ${TIMEOUT_MS / 1000} seconds`
        : (lastLine(text) ?? 'lh failed');
      reject(new LhError(why, { retry: /busy/i.test(text) || LOST.test(text) }));
    });
  });
}
