import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const electronVitePkg = require.resolve('electron-vite/package.json');
const electronViteBin = join(dirname(electronVitePkg), 'bin', 'electron-vite.js');

const cleanEnv = { ...process.env };
// Ensure Electron GUI launches properly even when invoked from an Electron-based IDE terminal
delete cleanEnv.ELECTRON_RUN_AS_NODE;

const mode = process.argv[2] ?? 'dev';
const child = spawn(process.execPath, [electronViteBin, mode], {
  stdio: 'inherit',
  env: cleanEnv,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
