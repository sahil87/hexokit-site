/**
 * check-install — validates the fetched shll installer that hexokit.com serves
 * verbatim at /install.
 *
 * Upstream's truncated-download design puts its single `main` call on the last
 * line. Checking that anchor catches partial downloads, while the body check
 * catches an HTML 404 saved by a mis-fetch. A failed deploy is better than
 * serving a broken installer.
 *
 * Usage (deploy.yml):
 *   node scripts/check-install.mjs <path>   # reads <path> without modifying it
 *
 * Exported for tests: `checkInstall(source)` is pure and returns nothing.
 * Importing this module runs nothing (the CLI is behind the module-is-main
 * guard).
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const LOG_PREFIX = 'check-install:';
const ANCHOR = 'main "$@"';

/** Throw when `source` is empty, HTML, or missing upstream's final anchor. */
export function checkInstall(source) {
  const trimmedStart = source.trimStart();
  if (trimmedStart === '' || trimmedStart.startsWith('<')) {
    throw new Error(`${LOG_PREFIX} public/install does not look like the shll install script`);
  }

  const lines = source.split('\n');
  let anchorIndex = -1;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].trim() !== '') {
      anchorIndex = i;
      break;
    }
  }
  const lastLine = lines[anchorIndex].trimEnd();
  if (lastLine !== ANCHOR) {
    throw new Error(
      `${LOG_PREFIX} expected the upstream script to end with 'main "$@"' (its truncated-download anchor) — got: ${lines[anchorIndex]}`,
    );
  }
}

function usage() {
  console.error('usage: node scripts/check-install.mjs <path>');
  process.exit(2);
}

async function main() {
  const target = process.argv[2];
  if (!target) usage();

  try {
    const source = await readFile(target, 'utf8');
    checkInstall(source);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error(detail.startsWith(LOG_PREFIX) ? detail : `${LOG_PREFIX} ${detail}`);
    process.exit(1);
  }
}

// Module-is-main guard: importing this module (from the test suite) must not
// run the CLI.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
