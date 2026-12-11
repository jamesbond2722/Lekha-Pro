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

// 2b. Bundle background DB worker thread
esbuild.buildSync({
  entryPoints: ['electron/workers/dbWorker.ts'],
  outfile: path.join(outDir, 'dbWorker.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron', 'better-sqlite3'],
  sourcemap: false,
});

// 2c. Bundle sandboxed plugin runner worker (.cjs required because package.json has "type": "module")
if (fs.existsSync('electron/engine/plugin/pluginRunnerWorker.ts')) {
  esbuild.buildSync({
    entryPoints: ['electron/engine/plugin/pluginRunnerWorker.ts'],
    outfile: path.join(outDir, 'pluginRunnerWorker.cjs'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    external: ['better-sqlite3'],
    sourcemap: false,
  });
}

// 3. Copy templates, migrations, report definitions, statutory data, and app icons into dist-electron
fs.cpSync('electron/templates', path.join(outDir, 'templates'), { recursive: true });
fs.cpSync('electron/migrations', path.join(outDir, 'migrations'), { recursive: true });
fs.cpSync('electron/engine/reports/defs', path.join(outDir, 'defs'), { recursive: true });
if (fs.existsSync('electron/data')) fs.cpSync('electron/data', path.join(outDir, 'data'), { recursive: true });
if (fs.existsSync('build/icon.png')) fs.copyFileSync('build/icon.png', path.join(outDir, 'icon.png'));
if (fs.existsSync('build/icon.ico')) fs.copyFileSync('build/icon.ico', path.join(outDir, 'icon.ico'));
if (fs.existsSync('resources/ocr')) fs.cpSync('resources/ocr', path.join(outDir, 'ocr'), { recursive: true });

console.log('Successfully compiled Electron main process into dist-electron/');
