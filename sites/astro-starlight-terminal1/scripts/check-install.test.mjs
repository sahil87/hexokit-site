/**
 * Unit tests for the read-only install-script validator. Run with the site's
 * pnpm-installed Node toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/check-install.test.mjs
 *
 * Pins `checkInstall` against a FROZEN byte-for-byte copy of the canonical
 * upstream script — `scripts/fixtures/install-upstream.sh` (sahil87/shll
 * `scripts/install.sh` @ a8f11e2, 2026-09-29). No test fetches the network;
 * deploy.yml's curl and this validator are the live gates for upstream drift.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { checkInstall } from './check-install.mjs';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(scriptDir, 'fixtures', 'install-upstream.sh');
const fixture = readFileSync(fixturePath, 'utf8');
const checkerPath = join(scriptDir, 'check-install.mjs');

const SH_AVAILABLE = spawnSync('sh', ['-c', 'true']).status === 0;

function writeTmp(name, content) {
  const dir = mkdtempSync(join(tmpdir(), 'check-install-'));
  const path = join(dir, name);
  writeFileSync(path, content, 'utf8');
  return path;
}

test('the frozen upstream fixture passes validation', () => {
  assert.equal(checkInstall(fixture), undefined);
});

test('sh -n parses the frozen fixture (valid POSIX sh)', (t) => {
  if (!SH_AVAILABLE) {
    t.skip('sh is not on PATH');
    return;
  }
  const result = spawnSync('sh', ['-n', fixturePath], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('missing anchor (upstream last line changed) throws, quoting the line', () => {
  assert.throws(
    () => checkInstall('#!/bin/sh\nexec main "$@"\n'),
    (err) => {
      assert.equal(
        err.message,
        'check-install: expected the upstream script to end with \'main "$@"\' (its truncated-download anchor) — got: exec main "$@"',
      );
      return true;
    },
  );
});

test('HTML body or empty input throws the not-a-script error', () => {
  for (const source of [
    '<!DOCTYPE html>\n<html><body>404</body></html>\n',
    '   <html></html>',
    '',
    '   \n  \n',
  ]) {
    assert.throws(
      () => checkInstall(source),
      /does not look like the shll install script/,
    );
  }
});

test('CLI validates <path>, exits 0 silently, and leaves it byte-identical', () => {
  const target = writeTmp('install', fixture);
  const result = spawnSync('node', [checkerPath, target], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
  assert.equal(readFileSync(target, 'utf8'), fixture, 'validated file was modified');
});

test('CLI on an HTML body exits 1 with a check-install: stderr line, file unchanged', () => {
  const html = '<!DOCTYPE html>\n<html><body>404</body></html>\n';
  const target = writeTmp('install', html);
  const result = spawnSync('node', [checkerPath, target], { encoding: 'utf8' });
  assert.equal(result.status, 1, `expected exit 1: ${result.stderr}`);
  assert.ok(result.stderr.includes('check-install:'), result.stderr);
  assert.equal(readFileSync(target, 'utf8'), html, 'HTML file was modified');
});

test('CLI with no argument prints usage and exits 2', () => {
  const result = spawnSync('node', [checkerPath], { encoding: 'utf8' });
  assert.equal(result.status, 2, `expected exit 2: ${result.stderr}`);
  assert.equal(result.stderr, 'usage: node scripts/check-install.mjs <path>\n');
});
