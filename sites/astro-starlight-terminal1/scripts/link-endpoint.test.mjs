/**
 * Unit tests for the static host-link bootstrap script served at
 * `https://hexokit.com/link` (`public/link`). Run with the site's Node
 * toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/link-endpoint.test.mjs
 *
 * Offline by design: stubs `curl` and `xk` inside temporary PATH directories
 * and isolates Homebrew lookup via `HEXOKIT_EXTRA_PATH` so the suite never
 * hits the network or the host machine's installed `xk`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const linkScriptPath = join(scriptDir, '..', 'public', 'link');

const SH_AVAILABLE = spawnSync('sh', ['-c', 'true']).status === 0;

function makeTmpDir(t, prefix = 'hexokit-link-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeExecutable(dir, name, content) {
  const full = join(dir, name);
  writeFileSync(full, content, { mode: 0o755 });
  return full;
}

function runLink(args, { pathPrefix, extraPath = '' }) {
  const base = '/usr/bin:/bin';
  const env = {
    ...process.env,
    PATH: pathPrefix ? `${pathPrefix}:${base}` : base,
    HEXOKIT_EXTRA_PATH: extraPath,
  };
  return spawnSync('sh', [linkScriptPath, ...args], { encoding: 'utf8', env });
}

test('public/link exists, parses with sh -n, and ends with truncated-download-safe main "$@"', (t) => {
  assert.equal(existsSync(linkScriptPath), true, 'public/link must exist');
  const raw = readFileSync(linkScriptPath, 'utf8');
  assert.ok(raw.startsWith('#!/bin/sh\n'), 'expected POSIX #!/bin/sh shebang');

  const lines = raw
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  assert.equal(lines[lines.length - 1], 'main "$@"', 'last non-empty line must be main "$@"');

  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const check = spawnSync('sh', ['-n', linkScriptPath], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
});

test('no arguments exits 2 with usage on stderr without invoking curl or xk', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const log = join(bin, 'calls');
  writeExecutable(bin, 'curl', `#!/bin/sh\necho "curl:$*" >> '${log}'\nexit 1\n`);
  writeExecutable(bin, 'xk', `#!/bin/sh\necho "xk:$*" >> '${log}'\nexit 1\n`);

  const res = runLink([], { pathPrefix: bin });
  assert.equal(res.status, 2, `expected exit 2, got ${res.status}: ${res.stderr}`);
  assert.match(res.stderr, /usage:.*hexokit\.com\/link/);
  assert.equal(existsSync(log), false, 'curl and xk must not run on missing peer arg');
});

test('already-installed xk on PATH skips curl and forwards all args verbatim', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const curlLog = join(bin, 'curl.log');
  const xkArgs = join(bin, 'xk.args');
  writeExecutable(bin, 'curl', `#!/bin/sh\necho "$*" >> '${curlLog}'\nexit 1\n`);
  writeExecutable(
    bin,
    'xk',
    `#!/bin/sh\nfor a in "$@"; do printf '%s\\n' "$a"; done > '${xkArgs}'\nprintf 'https://hk-new.ts.net\\n'\n`,
  );

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net', '--name', 'ws-04', '--one-way'], {
    pathPrefix: bin,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(existsSync(curlLog), false, 'curl must not run when xk is already on PATH');
  assert.equal(res.stdout, 'https://hk-new.ts.net\n');
  assert.deepEqual(readFileSync(xkArgs, 'utf8').trimEnd().split('\n'), [
    'hosts',
    'link',
    'hk-mac-mini.bat-ordinal.ts.net',
    '--name',
    'ws-04',
    '--one-way',
  ]);
});

test('xk found only in Homebrew extra PATH skips curl and runs xk hosts link', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const brewBin = makeTmpDir(t, 'hexokit-brew-');
  const curlLog = join(bin, 'curl.log');
  const xkLog = join(brewBin, 'xk.log');
  writeExecutable(bin, 'curl', `#!/bin/sh\necho "$*" >> '${curlLog}'\nexit 1\n`);
  writeExecutable(brewBin, 'xk', `#!/bin/sh\necho "$*" > '${xkLog}'\n`);

  const res = runLink(['https://hk-mac-mini.bat-ordinal.ts.net'], {
    pathPrefix: bin,
    extraPath: brewBin,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(existsSync(curlLog), false, 'curl must not run when xk is in Homebrew prefix');
  assert.equal(
    readFileSync(xkLog, 'utf8').trim(),
    'hosts link https://hk-mac-mini.bat-ordinal.ts.net',
  );
});

test('missing xk curls https://hexokit.com/install into sh -s -- hexokit, then runs newly installed xk', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const brewBin = makeTmpDir(t, 'hexokit-brew-');
  const curlLog = join(bin, 'curl.log');
  const installArgsLog = join(bin, 'install.args');
  const xkLog = join(brewBin, 'xk.log');

  // Fake curl outputs an install script that records its args and drops `xk` into brewBin.
  writeExecutable(
    bin,
    'curl',
    `#!/bin/sh
echo "$*" > '${curlLog}'
cat <<'EOF'
#!/bin/sh
echo "$*" > '${installArgsLog}'
cat <<'XK' > '${brewBin}/xk'
#!/bin/sh
echo "$*" > '${xkLog}'
XK
chmod +x '${brewBin}/xk'
EOF
`,
  );

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net', '--json'], {
    pathPrefix: bin,
    extraPath: brewBin,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(
    readFileSync(curlLog, 'utf8').trim(),
    '-fsSL https://hexokit.com/install',
    'expected exact curl -fsSL https://hexokit.com/install',
  );
  assert.equal(
    readFileSync(installArgsLog, 'utf8').trim(),
    'hexokit',
    'installer must be invoked with hexokit subset argument',
  );
  assert.equal(
    readFileSync(xkLog, 'utf8').trim(),
    'hosts link hk-mac-mini.bat-ordinal.ts.net --json',
  );
});

test('failing curl aborts with curl exit status without running xk', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  writeExecutable(bin, 'curl', '#!/bin/sh\necho "network error" >&2\nexit 22\n');

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net'], { pathPrefix: bin });
  assert.equal(res.status, 22, `expected curl exit 22, got ${res.status}`);
});

test('installer finishing without xk on PATH exits 1 with clear error', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  writeExecutable(bin, 'curl', '#!/bin/sh\necho "#!/bin/sh"\necho "true"\n');

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net'], { pathPrefix: bin });
  assert.equal(res.status, 1, `expected exit 1, got ${res.status}`);
  assert.match(res.stderr, /hexokit-link:.*'xk' was not found on PATH/);
});
