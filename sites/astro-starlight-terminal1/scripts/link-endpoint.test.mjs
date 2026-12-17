/**
 * Unit tests for the frozen static forwarding shims served at
 * `https://hexokit.com/install` (`public/install`) and
 * `https://hexokit.com/link` (`public/link`). Run with the site's Node
 * toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/link-endpoint.test.mjs
 *
 * Offline by design: stubs `curl` inside a temporary PATH directory so the
 * suite never hits the network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const publicDir = join(scriptDir, '..', 'public');
const SH_AVAILABLE = spawnSync('sh', ['-c', 'true']).status === 0;

const SHIMS = [
  {
    name: 'install',
    path: join(publicDir, 'install'),
    targetUrl: 'https://shll.ai/install',
    sampleArgs: ['--no-shell-setup', 'hop', 'arg with spaces'],
  },
  {
    name: 'link',
    path: join(publicDir, 'link'),
    targetUrl: 'https://shll.ai/link',
    sampleArgs: ['hk-mac-mini.bat-ordinal.ts.net', '--name', 'ws 04', '--one-way'],
  },
];

function makeTmpDir(t, prefix = 'hexokit-shim-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeExecutable(dir, name, content) {
  mkdirSync(dir, { recursive: true });
  const full = join(dir, name);
  writeFileSync(full, content, { mode: 0o755 });
  return full;
}

function runShim(shimPath, args, { pathPrefix }) {
  const base = '/usr/bin:/bin';
  return spawnSync('sh', [shimPath, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${pathPrefix}:${base}`,
    },
  });
}

for (const shim of SHIMS) {
  test(`public/${shim.name} exists, parses with sh -n, ends with main "$@", and targets ${shim.targetUrl}`, (t) => {
    assert.equal(existsSync(shim.path), true, `public/${shim.name} must exist`);
    const raw = readFileSync(shim.path, 'utf8');
    assert.ok(raw.startsWith('#!/bin/sh\n'), 'expected POSIX #!/bin/sh shebang');
    assert.match(raw, /^set -eu$/m, 'expected set -eu');
    assert.ok(raw.includes(shim.targetUrl), `expected target URL ${shim.targetUrl}`);

    const lines = raw
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    assert.equal(lines[lines.length - 1], 'main "$@"', 'last non-empty line must be main "$@"');

    if (!SH_AVAILABLE) {
      t.skip('sh is not on PATH');
      return;
    }
    const check = spawnSync('sh', ['-n', shim.path], { encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
  });

  test(`public/${shim.name} fetches ${shim.targetUrl} via curl -fsSL and forwards arguments verbatim`, (t) => {
    if (!SH_AVAILABLE) {
      t.skip('sh is not on PATH');
      return;
    }
    const bin = makeTmpDir(t);
    const curlLog = join(bin, 'curl.args');
    const forwardedLog = join(bin, 'forwarded.args');

    writeExecutable(
      bin,
      'curl',
      `#!/bin/sh
printf '%s\\n' "$@" > '${curlLog}'
cat <<'EOF'
#!/bin/sh
printf '%s\\n' "$#" > '${forwardedLog}'
for a in "$@"; do printf '%s\\n' "$a" >> '${forwardedLog}'; done
printf 'forwarded-ok\\n'
EOF
`,
    );

    const res = runShim(shim.path, shim.sampleArgs, { pathPrefix: bin });
    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.stdout, 'forwarded-ok\n');
    assert.deepEqual(readFileSync(curlLog, 'utf8').trimEnd().split('\n'), [
      '-fsSL',
      shim.targetUrl,
    ]);
    assert.deepEqual(readFileSync(forwardedLog, 'utf8').trimEnd().split('\n'), [
      String(shim.sampleArgs.length),
      ...shim.sampleArgs,
    ]);
  });

  test(`public/${shim.name} handles zero arguments cleanly`, (t) => {
    if (!SH_AVAILABLE) {
      t.skip('sh is not on PATH');
      return;
    }
    const bin = makeTmpDir(t);
    const countLog = join(bin, 'argc');

    writeExecutable(
      bin,
      'curl',
      `#!/bin/sh
cat <<'EOF'
#!/bin/sh
printf '%s\\n' "$#" > '${countLog}'
EOF
`,
    );

    const res = runShim(shim.path, [], { pathPrefix: bin });
    assert.equal(res.status, 0, res.stderr);
    assert.equal(readFileSync(countLog, 'utf8').trim(), '0');
  });

  test(`public/${shim.name} fails closed when curl exits non-zero without executing any payload`, (t) => {
    if (!SH_AVAILABLE) {
      t.skip('sh is not on PATH');
      return;
    }
    const bin = makeTmpDir(t);
    const ranFlag = join(bin, 'payload.ran');

    writeExecutable(
      bin,
      'curl',
      `#!/bin/sh
echo "touch '${ranFlag}'"
echo "curl: (22) HTTP 500" >&2
exit 22
`,
    );

    const res = runShim(shim.path, shim.sampleArgs, { pathPrefix: bin });
    assert.equal(res.status, 22, `expected curl exit 22, got ${res.status}`);
    assert.equal(existsSync(ranFlag), false, 'payload must never execute on curl failure');
  });
}
