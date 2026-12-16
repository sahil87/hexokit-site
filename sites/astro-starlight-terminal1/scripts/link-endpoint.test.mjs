/**
 * Unit tests for the static host-link bootstrap script served at
 * `https://hexokit.com/link` (`public/link`). Run with the site's Node
 * toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/link-endpoint.test.mjs
 *
 * Offline by design: stubs `curl`, `uname`, `xk`, and hash utilities inside
 * temporary PATH directories, isolates `$HOME` and `TMPDIR`, and overrides
 * `HEXOKIT_EXTRA_PATH` so the suite never hits the network or the host
 * machine's installed `xk`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const linkScriptPath = join(scriptDir, '..', 'public', 'link');
const RELEASE_BASE = 'https://github.com/sahil87/hexokit/releases/latest/download';

const SH_AVAILABLE = spawnSync('sh', ['-c', 'true']).status === 0;

function makeTmpDir(t, prefix = 'hexokit-link-') {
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

function sha256Hex(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function findCommand(name) {
  const res = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : null;
}

/**
 * Build a minimal PATH directory containing symlinks to only the system tools
 * needed by `public/link` (excluding `sha256sum` and `shasum` unless requested).
 */
function makeMinimalBin(t, { includeTools = [] } = {}) {
  const dir = makeTmpDir(t, 'hexokit-minbin-');
  const required = ['mktemp', 'rm', 'tar', 'gzip', 'chmod', 'uname', 'cp', 'cat', 'sh', ...includeTools];
  for (const tool of required) {
    const found = findCommand(tool);
    if (found) {
      symlinkSync(found, join(dir, tool));
    }
  }
  return dir;
}

function writeUnameStub(dir, osName, archName) {
  writeExecutable(
    dir,
    'uname',
    `#!/bin/sh
case "$1" in
  -s) printf '%s\\n' '${osName}' ;;
  -m) printf '%s\\n' '${archName}' ;;
  *) exit 1 ;;
esac
`,
  );
}

/**
 * Pack a stub `hexokit` executable into a `.tar.gz` and return its path + SHA256.
 */
function makeReleaseTarball(t, { hexokitBody, memberName = 'hexokit' }) {
  const stage = makeTmpDir(t, 'hexokit-stage-');
  const outDir = makeTmpDir(t, 'hexokit-out-');
  writeExecutable(stage, memberName, hexokitBody);
  const tarPath = join(outDir, 'archive.tar.gz');
  const res = spawnSync('tar', ['-czf', tarPath, '-C', stage, memberName], { encoding: 'utf8' });
  assert.equal(res.status, 0, `tar failed: ${res.stderr}`);
  return { tarPath, sha256: sha256Hex(tarPath) };
}

/**
 * Write a stub `curl` supporting `-fsSL <url> -o <dest>` backed by a URL→file map.
 */
function writeCurlStub(dir, { urlToFile, logPath }) {
  const cases = Object.entries(urlToFile)
    .map(([url, file]) => `  '${url}') cp '${file}' "$out" ;;`)
    .join('\n');

  writeExecutable(
    dir,
    'curl',
    `#!/bin/sh
url=""
out=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -*) shift ;;
    *) url="$1"; shift ;;
  esac
done
printf '%s\\n' "$url" >> '${logPath}'
case "$url" in
${cases}
  *) echo "unexpected curl url: $url" >&2; exit 22 ;;
esac
`,
  );
}

function runLink(args, { pathValue, pathPrefix, homeDir, scratchTmp, extraPath = '' }) {
  const base = '/usr/bin:/bin';
  const env = {
    ...process.env,
    HOME: homeDir,
    TMPDIR: scratchTmp,
    PATH: pathValue ?? (pathPrefix ? `${pathPrefix}:${base}` : base),
    HEXOKIT_EXTRA_PATH: extraPath,
  };
  return spawnSync('sh', [linkScriptPath, ...args], { encoding: 'utf8', env });
}

test('public/link exists, parses with sh -n, ends with main "$@", and avoids install/brew coupling', (t) => {
  assert.equal(existsSync(linkScriptPath), true, 'public/link must exist');
  const raw = readFileSync(linkScriptPath, 'utf8');
  assert.ok(raw.startsWith('#!/bin/sh\n'), 'expected POSIX #!/bin/sh shebang');
  assert.match(raw, /^set -eu$/m, 'expected set -eu');

  const lines = raw
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  assert.equal(lines[lines.length - 1], 'main "$@"', 'last non-empty line must be main "$@"');

  const codeLines = lines.filter((l) => !l.trimStart().startsWith('#')).join('\n');
  assert.doesNotMatch(codeLines, /hexokit\.com\/install/, 'must not invoke hexokit.com/install');
  assert.doesNotMatch(codeLines, /\bbrew\b/, 'must not invoke brew');
  assert.doesNotMatch(codeLines, /\bshll\s+(install|update)\b/, 'must not invoke shll commands');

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
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const log = join(bin, 'calls');
  writeExecutable(bin, 'curl', `#!/bin/sh\necho "curl:$*" >> '${log}'\nexit 1\n`);
  writeExecutable(bin, 'xk', `#!/bin/sh\necho "xk:$*" >> '${log}'\nexit 1\n`);

  const res = runLink([], { pathPrefix: bin, homeDir, scratchTmp });
  assert.equal(res.status, 2, `expected exit 2, got ${res.status}: ${res.stderr}`);
  assert.match(res.stderr, /usage:.*hexokit\.com\/link/);
  assert.equal(existsSync(log), false, 'curl and xk must not run on missing peer arg');
  assert.deepEqual(readdirSync(scratchTmp), [], 'must not create temp dir on missing args');
});

test('already-installed xk on PATH skips curl and runs xk hosts link verbatim (no --bootstrap)', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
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
    homeDir,
    scratchTmp,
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

test('xk found in $HOME/.local/share/shll/bin, $HOME/.local/bin, or HEXOKIT_EXTRA_PATH skips curl', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }

  const locations = [
    { label: 'shll user bin', setup: (homeDir) => ({ dir: join(homeDir, '.local', 'share', 'shll', 'bin'), extraPath: '' }) },
    { label: '~/.local/bin', setup: (homeDir) => ({ dir: join(homeDir, '.local', 'bin'), extraPath: '' }) },
    { label: 'HEXOKIT_EXTRA_PATH', setup: (_homeDir, extraDir) => ({ dir: extraDir, extraPath: extraDir }) },
  ];

  for (const loc of locations) {
    const bin = makeTmpDir(t);
    const homeDir = makeTmpDir(t, 'hexokit-home-');
    const extraDir = makeTmpDir(t, 'hexokit-brew-');
    const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
    const { dir, extraPath } = loc.setup(homeDir, extraDir);
    const curlLog = join(bin, 'curl.log');
    const xkLog = join(bin, 'xk.log');

    writeExecutable(bin, 'curl', `#!/bin/sh\necho "$*" >> '${curlLog}'\nexit 1\n`);
    writeExecutable(dir, 'xk', `#!/bin/sh\necho "$*" > '${xkLog}'\n`);

    const res = runLink(['https://hk-mac-mini.bat-ordinal.ts.net'], {
      pathPrefix: bin,
      homeDir,
      scratchTmp,
      extraPath,
    });
    assert.equal(res.status, 0, `${loc.label}: ${res.stderr}`);
    assert.equal(existsSync(curlLog), false, `${loc.label}: curl must not run`);
    assert.equal(
      readFileSync(xkLog, 'utf8').trim(),
      'hosts link https://hk-mac-mini.bat-ordinal.ts.net',
      `${loc.label}: unexpected xk args`,
    );
  }
});

test('missing xk downloads static tarball + checksums, verifies SHA256, exports HEXOKIT_BOOTSTRAP_TMP, and execs --bootstrap', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(bin, 'curl.log');
  const argsLog = join(bin, 'hexokit.args');
  const envLog = join(bin, 'hexokit.env');
  const selfLog = join(bin, 'hexokit.self');

  const { tarPath, sha256 } = makeReleaseTarball(t, {
    hexokitBody: `#!/bin/sh
for a in "$@"; do printf '%s\\n' "$a"; done > '${argsLog}'
printf '%s\\n' "$HEXOKIT_BOOTSTRAP_TMP" > '${envLog}'
printf '%s\\n' "$0" > '${selfLog}'
printf 'bootstrap-ok\\n'
`,
  });

  const asset = 'hexokit-linux-amd64.tar.gz';
  const checksumsPath = join(bin, 'checksums.txt');
  writeFileSync(checksumsPath, `${sha256}  ${asset}\n`);

  writeUnameStub(bin, 'Linux', 'x86_64');
  writeCurlStub(bin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net', '--json', '--name', 'ws-04'], {
    pathPrefix: bin,
    homeDir,
    scratchTmp,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stdout, 'bootstrap-ok\n');

  assert.deepEqual(readFileSync(curlLog, 'utf8').trimEnd().split('\n'), [
    `${RELEASE_BASE}/${asset}`,
    `${RELEASE_BASE}/checksums.txt`,
  ]);
  assert.deepEqual(readFileSync(argsLog, 'utf8').trimEnd().split('\n'), [
    'hosts',
    'link',
    '--bootstrap',
    'hk-mac-mini.bat-ordinal.ts.net',
    '--json',
    '--name',
    'ws-04',
  ]);

  const exportedTmp = readFileSync(envLog, 'utf8').trim();
  const selfPath = readFileSync(selfLog, 'utf8').trim();
  assert.equal(isAbsolute(exportedTmp), true, 'HEXOKIT_BOOTSTRAP_TMP must be absolute');
  assert.equal(existsSync(exportedTmp), true, 'HEXOKIT_BOOTSTRAP_TMP must exist when hexokit runs');
  assert.equal(dirname(selfPath), exportedTmp, 'executed hexokit must live inside HEXOKIT_BOOTSTRAP_TMP');
});

test('OS and architecture mapping selects the expected release asset for all supported platforms', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }

  const cases = [
    ['Darwin', 'arm64', 'hexokit-darwin-arm64.tar.gz'],
    ['Darwin', 'x86_64', 'hexokit-darwin-amd64.tar.gz'],
    ['Linux', 'aarch64', 'hexokit-linux-arm64.tar.gz'],
    ['Linux', 'amd64', 'hexokit-linux-amd64.tar.gz'],
    ['Linux', 'x86_64', 'hexokit-linux-amd64.tar.gz'],
  ];

  for (const [osName, archName, expectedAsset] of cases) {
    const bin = makeTmpDir(t);
    const homeDir = makeTmpDir(t, 'hexokit-home-');
    const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
    const curlLog = join(bin, 'curl.log');
    const { tarPath, sha256 } = makeReleaseTarball(t, { hexokitBody: '#!/bin/sh\nexit 0\n' });
    const checksumsPath = join(bin, 'checksums.txt');
    writeFileSync(checksumsPath, `${sha256}  ${expectedAsset}\n`);

    writeUnameStub(bin, osName, archName);
    writeCurlStub(bin, {
      urlToFile: {
        [`${RELEASE_BASE}/${expectedAsset}`]: tarPath,
        [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
      },
      logPath: curlLog,
    });

    const res = runLink(['peer.ts.net'], { pathPrefix: bin, homeDir, scratchTmp });
    assert.equal(res.status, 0, `${osName}/${archName}: ${res.stderr}`);
    assert.equal(
      readFileSync(curlLog, 'utf8').trimEnd().split('\n')[0],
      `${RELEASE_BASE}/${expectedAsset}`,
    );
  }
});

test('unsupported OS or architecture exits 1 with clear error before calling curl', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }

  for (const [osName, archName, pattern] of [
    ['FreeBSD', 'x86_64', /hexokit-link: unsupported OS: FreeBSD/],
    ['Linux', 'armv7l', /hexokit-link: unsupported architecture: armv7l/],
  ]) {
    const bin = makeTmpDir(t);
    const homeDir = makeTmpDir(t, 'hexokit-home-');
    const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
    const curlLog = join(bin, 'curl.log');

    writeUnameStub(bin, osName, archName);
    writeExecutable(bin, 'curl', `#!/bin/sh\necho "$*" >> '${curlLog}'\nexit 1\n`);

    const res = runLink(['peer.ts.net'], { pathPrefix: bin, homeDir, scratchTmp });
    assert.equal(res.status, 1, `expected exit 1 for ${osName}/${archName}`);
    assert.match(res.stderr, pattern);
    assert.equal(existsSync(curlLog), false, 'curl must not run on unsupported OS/arch');
    assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must not be created');
  }
});

test('SHA256 checksum mismatch fails closed, cleans up temp dir, and never executes hexokit', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(bin, 'curl.log');
  const ranFlag = join(bin, 'hexokit.ran');

  const { tarPath } = makeReleaseTarball(t, {
    hexokitBody: `#!/bin/sh\ntouch '${ranFlag}'\nexit 0\n`,
  });
  const asset = 'hexokit-linux-amd64.tar.gz';
  const checksumsPath = join(bin, 'checksums.txt');
  writeFileSync(checksumsPath, `${'0'.repeat(64)}  ${asset}\n`);

  writeUnameStub(bin, 'Linux', 'x86_64');
  writeCurlStub(bin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['peer.ts.net'], { pathPrefix: bin, homeDir, scratchTmp });
  assert.equal(res.status, 1, `expected exit 1, got ${res.status}`);
  assert.match(res.stderr, /hexokit-link: SHA256 checksum mismatch/);
  assert.equal(existsSync(ranFlag), false, 'hexokit must never execute on checksum mismatch');
  assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must be cleaned up on checksum mismatch');
});

test('missing asset entry in checksums.txt fails closed, cleans up temp dir, and never executes hexokit', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(bin, 'curl.log');
  const ranFlag = join(bin, 'hexokit.ran');

  const { tarPath, sha256 } = makeReleaseTarball(t, {
    hexokitBody: `#!/bin/sh\ntouch '${ranFlag}'\nexit 0\n`,
  });
  const asset = 'hexokit-linux-amd64.tar.gz';
  const checksumsPath = join(bin, 'checksums.txt');
  writeFileSync(checksumsPath, `${sha256}  hexokit-darwin-arm64.tar.gz\n`);

  writeUnameStub(bin, 'Linux', 'x86_64');
  writeCurlStub(bin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['peer.ts.net'], { pathPrefix: bin, homeDir, scratchTmp });
  assert.equal(res.status, 1, `expected exit 1, got ${res.status}`);
  assert.match(res.stderr, /hexokit-link: checksum entry for hexokit-linux-amd64\.tar\.gz not found/);
  assert.equal(existsSync(ranFlag), false, 'hexokit must never execute when checksum entry is missing');
  assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must be cleaned up on missing checksum entry');
});

test('missing both sha256sum and shasum fails closed, cleans up temp dir, and never executes hexokit', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const minBin = makeMinimalBin(t);
  const stubBin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(stubBin, 'curl.log');
  const ranFlag = join(stubBin, 'hexokit.ran');

  const { tarPath, sha256 } = makeReleaseTarball(t, {
    hexokitBody: `#!/bin/sh\ntouch '${ranFlag}'\nexit 0\n`,
  });
  const asset = 'hexokit-linux-amd64.tar.gz';
  const checksumsPath = join(stubBin, 'checksums.txt');
  writeFileSync(checksumsPath, `${sha256}  ${asset}\n`);

  writeUnameStub(stubBin, 'Linux', 'x86_64');
  writeCurlStub(stubBin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['peer.ts.net'], {
    pathValue: `${stubBin}:${minBin}`,
    homeDir,
    scratchTmp,
  });
  assert.equal(res.status, 1, `expected exit 1, got ${res.status}`);
  assert.match(res.stderr, /hexokit-link: neither sha256sum nor shasum found/);
  assert.equal(existsSync(ranFlag), false, 'hexokit must never execute without a hash tool');
  assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must be cleaned up when hash tool is missing');
});

test('shasum -a 256 fallback succeeds when sha256sum is absent', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const minBin = makeMinimalBin(t);
  const stubBin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(stubBin, 'curl.log');
  const shasumLog = join(stubBin, 'shasum.log');
  const argsLog = join(stubBin, 'hexokit.args');

  const { tarPath, sha256 } = makeReleaseTarball(t, {
    hexokitBody: `#!/bin/sh\necho "$*" > '${argsLog}'\n`,
  });
  const asset = 'hexokit-darwin-arm64.tar.gz';
  const checksumsPath = join(stubBin, 'checksums.txt');
  writeFileSync(checksumsPath, `${sha256}  ${asset}\n`);

  writeUnameStub(stubBin, 'Darwin', 'arm64');
  writeExecutable(
    stubBin,
    'shasum',
    `#!/bin/sh
echo "$1 $2" > '${shasumLog}'
if [ "$1" = "-a" ] && [ "$2" = "256" ]; then
  printf '%s  %s\\n' '${sha256}' "$3"
  exit 0
fi
exit 1
`,
  );
  writeCurlStub(stubBin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['peer.ts.net'], {
    pathValue: `${stubBin}:${minBin}`,
    homeDir,
    scratchTmp,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(readFileSync(shasumLog, 'utf8').trim(), '-a 256');
  assert.equal(readFileSync(argsLog, 'utf8').trim(), 'hosts link --bootstrap peer.ts.net');
});

test('failing curl aborts with curl exit status and cleans up temp dir', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  writeUnameStub(bin, 'Linux', 'x86_64');
  writeExecutable(bin, 'curl', '#!/bin/sh\necho "network error" >&2\nexit 22\n');

  const res = runLink(['hk-mac-mini.bat-ordinal.ts.net'], {
    pathPrefix: bin,
    homeDir,
    scratchTmp,
  });
  assert.equal(res.status, 22, `expected curl exit 22, got ${res.status}`);
  assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must be cleaned up on curl failure');
});

test('archive missing hexokit binary exits non-zero and cleans up temp dir', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const bin = makeTmpDir(t);
  const homeDir = makeTmpDir(t, 'hexokit-home-');
  const scratchTmp = makeTmpDir(t, 'hexokit-tmp-');
  const curlLog = join(bin, 'curl.log');

  const { tarPath, sha256 } = makeReleaseTarball(t, {
    hexokitBody: '#!/bin/sh\nexit 0\n',
    memberName: 'not-hexokit',
  });
  const asset = 'hexokit-linux-amd64.tar.gz';
  const checksumsPath = join(bin, 'checksums.txt');
  writeFileSync(checksumsPath, `${sha256}  ${asset}\n`);

  writeUnameStub(bin, 'Linux', 'x86_64');
  writeCurlStub(bin, {
    urlToFile: {
      [`${RELEASE_BASE}/${asset}`]: tarPath,
      [`${RELEASE_BASE}/checksums.txt`]: checksumsPath,
    },
    logPath: curlLog,
  });

  const res = runLink(['peer.ts.net'], { pathPrefix: bin, homeDir, scratchTmp });
  assert.notEqual(res.status, 0, 'expected non-zero exit when hexokit is absent from tarball');
  assert.deepEqual(readdirSync(scratchTmp), [], 'temp dir must be cleaned up on tar failure');
});
