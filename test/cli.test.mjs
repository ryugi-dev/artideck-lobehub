import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const skip = process.platform === 'win32' && 'the stand-in lh is a shell script';

let dir;
let hub;
let server;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'artideck-lobehub-'));
  const calls = path.join(dir, 'calls');
  fs.writeFileSync(
    path.join(dir, 'lh'),
    `#!/bin/sh\necho "$LOBEHUB_WORKSPACE_ID $1 $2" >> '${calls}'\necho '[]'\n`,
    { mode: 0o755 },
  );
  fs.writeFileSync(path.join(dir, 'adeck'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  server = http.createServer((req, res) =>
    req.resume().on('end', () => res.end('{"result":{"serverInfo":{"name":"artideck"}}}')),
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  hub = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

async function run(...args) {
  const calls = path.join(dir, 'calls');
  fs.rmSync(calls, { force: true });
  const child = spawn(process.execPath, [CLI, ...args], {
    env: {
      ...process.env,
      ADECK_BIN: path.join(dir, 'adeck'),
      LH_BIN: path.join(dir, 'lh'),
      LOBEHUB_WORKSPACE_ID: 'the-space-lh-was-switched-to',
    },
  });
  const code = await new Promise((resolve) => child.on('close', resolve));
  return {
    code,
    calls: fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : [],
  };
}

test(
  'install and uninstall use the personal space, whatever space lh was switched to',
  { skip },
  async () => {
    assert.deepEqual(await run('install', '--hub', hub), {
      code: 0,
      calls: ['personal connector list', 'personal connector add'],
    });
    assert.deepEqual(await run('uninstall'), { code: 0, calls: ['personal connector remove'] });
  },
);

test('a workspace is used only when it is named', { skip }, async () => {
  assert.deepEqual(await run('install', '--hub', hub, '--workspace', 'ws1'), {
    code: 0,
    calls: ['ws1 connector list', 'ws1 connector add'],
  });
  assert.deepEqual(await run('uninstall', '--workspace', 'ws1'), {
    code: 0,
    calls: ['ws1 connector remove'],
  });
});
