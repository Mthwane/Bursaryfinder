import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronExe = require('electron');

const tempDir = mkdtempSync(join(tmpdir(), 'bf-smoke-'));
const userDataDir = join(tempDir, 'user-data');
const outFile = join(tempDir, 'smoke-result.json');
const mainEntry = resolve('out/main/index.js');

if (!existsSync(mainEntry)) {
  console.error('Missing built entry:', mainEntry, '— run npm run build first.');
  process.exit(1);
}

const cleanEnv = {
  ...process.env,
  ELECTRON_ENABLE_LOGGING: '1',
};
delete cleanEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(
  electronExe,
  [
    mainEntry,
    '--smoke-test',
    `--user-data-dir=${userDataDir}`,
    `--smoke-out=${outFile}`,
  ],
  {
    stdio: 'inherit',
    env: cleanEnv,
  }
);

const timer = setTimeout(() => {
  console.error('Smoke test timed out after 20s');
  child.kill();
  process.exit(1);
}, 20000);

child.on('exit', (code) => {
  clearTimeout(timer);
  try {
    if (code !== 0 || !existsSync(outFile)) {
      console.error(`Electron smoke test failed with exit code ${code}`);
      process.exit(1);
    }
    const result = JSON.parse(readFileSync(outFile, 'utf8'));
    console.log('Electron smoke test passed:', result);
    if (!result.nodeBlocked || !result.contextIsolated || result.heading !== 'BursaryFinder') {
      process.exit(1);
    }
    process.exit(0);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
