import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';

const outDir = 'dist-electron';
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

console.log('Building Electron main process and preload script with esbuild...');

// 1. Bundle main process
esbuild.buildSync({
  entryPoints: ['electron/main.cjs'],
  outfile: path.join(outDir, 'main.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron', 'better-sqlite3'],
  sourcemap: false,
});

// 2. Bundle preload script
esbuild.buildSync({
  entryPoints: ['electron/preload.cjs'],
  outfile: path.join(outDir, 'preload.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
});

// 3. Copy templates and migrations into dist-electron
fs.cpSync('electron/templates', path.join(outDir, 'templates'), { recursive: true });
fs.cpSync('electron/migrations', path.join(outDir, 'migrations'), { recursive: true });

console.log('Successfully compiled Electron main process into dist-electron/');
