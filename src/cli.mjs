#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { lh } from './lh.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const USAGE = `Usage: artideck-lobehub <install|uninstall> [--hub <url>] [--workspace <id>]

install    connect Artideck and LobeHub on this computer
uninstall  take the connection away; artifacts stay

--hub        address of the Artideck server (default http://127.0.0.1:27319)
--workspace  connect a LobeHub workspace instead of your personal space; its members see the connector`;

function adeck(...args) {
  const done = spawnSync(process.env.ADECK_BIN || 'adeck', ['integration', ...args], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (done.error?.code === 'ENOENT')
    throw new Error('adeck is not installed; run npx artideck install first');
  if (done.error) throw done.error;
  if (done.status !== 0)
    throw new Error(
      `adeck integration ${args[0]} failed; an adeck without that command needs adeck update\n${(done.stderr || done.stdout).trim()}`,
    );
}

async function checkHub(hub) {
  const answer = await fetch(new URL('/mcp', hub), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  })
    .then((res) => res.json())
    .catch(() => null);
  if (answer?.result?.serverInfo?.name !== 'artideck')
    throw new Error(
      `Artideck does not answer at ${hub}. Run adeck start in a project, or name its address with --hub.`,
    );
}

// `lh` keeps the space it was last switched to, which can be a team's.
const inSpace = (workspace = 'personal') => ({ ...process.env, LOBEHUB_WORKSPACE_ID: workspace });

async function install(hub, workspace) {
  const env = inSpace(workspace);
  await checkHub(hub);
  await lh(['connector', 'list', '--json', 'identifier'], env);
  adeck('add', process.platform === 'win32' ? `"${ROOT}"` : ROOT);
  await lh(
    [
      'connector',
      'add',
      '--name',
      'Artideck',
      '--identifier',
      'artideck',
      '--url',
      new URL('/mcp', hub).href,
      '--force',
    ],
    env,
  );
  console.log(
    `Artideck is connected in ${workspace ? `workspace ${workspace}` : 'your personal space'}. Restart LobeHub if it was open.`,
  );
}

async function uninstall(workspace) {
  adeck('remove', 'lobehub');
  await lh(['connector', 'remove', 'artideck', '--yes'], inSpace(workspace));
  console.log('Artideck is no longer connected to LobeHub.');
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      hub: { type: 'string' },
      workspace: { type: 'string' },
    },
  });
  const [action] = positionals;
  if (values.help || !['install', 'uninstall'].includes(action)) {
    console.log(USAGE);
    process.exitCode = values.help ? 0 : 1;
  } else if (action === 'install')
    await install(values.hub ?? 'http://127.0.0.1:27319', values.workspace);
  else await uninstall(values.workspace);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
