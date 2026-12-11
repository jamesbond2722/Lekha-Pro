import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const nodeCmd = process.execPath;

function formatSec(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function runCommand(label, command, args, { stream = false } = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(command, args, {
      stdio: stream ? 'inherit' : ['ignore', 'pipe', 'pipe'],
      shell: isWin && command !== nodeCmd,
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    if (!stream) {
      child.stdout?.on('data', (chunk) => {
        stdout += chunk.toString();
      });
      child.stderr?.on('data', (chunk) => {
        stderr += chunk.toString();
      });
    }

    child.on('error', (err) => {
      resolve({
        label,
        code: 1,
        durationMs: Date.now() - start,
        stdout,
        stderr: `${stderr}\n${err.message}`.trim(),
      });
    });

    child.on('close', (code) => {
      resolve({
        label,
        code: code ?? 1,
        durationMs: Date.now() - start,
        stdout,
        stderr,
      });
    });
  });
}

async function runStage1Parallel() {
  console.log('\n=== Stage 1 (parallel): typecheck, lint, check:colors, check:wording, check:modals ===');
  const stageStart = Date.now();

  const tasks = [
    runCommand('typecheck', npmCmd, ['run', 'typecheck']),
    runCommand('lint', npmCmd, ['run', 'lint']),
    runCommand('check:colors', npmCmd, ['run', 'check:colors']),
    runCommand('check:wording', npmCmd, ['run', 'check:wording']),
    runCommand('check:modals', npmCmd, ['run', 'check:modals']),
  ];

  const results = await Promise.all(tasks);
  let failed = false;

  for (const res of results) {
    const status = res.code === 0 ? 'PASS' : `FAIL (exit ${res.code})`;
    console.log(`  [${status}] ${res.label} (${formatSec(res.durationMs)})`);
    if (res.code !== 0) {
      failed = true;
      if (res.stdout.trim()) console.log(res.stdout.trim());
      if (res.stderr.trim()) console.error(res.stderr.trim());
    } else if (res.label === 'check:colors' || res.label === 'check:wording' || res.label === 'check:modals') {
      const summaryLine = res.stdout
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.startsWith('OK:'))
        .pop();
      if (summaryLine) console.log(`    ${summaryLine}`);
    }
  }

  const stageMs = Date.now() - stageStart;
  if (failed) {
    console.error(`\nStage 1 FAILED in ${formatSec(stageMs)}. Stopping early.`);
    process.exit(1);
  }
  console.log(`Stage 1 PASSED in ${formatSec(stageMs)}`);
  return stageMs;
}

async function runStage2Tests() {
  console.log('\n=== Stage 2: vitest run (full suite, isolate: true) ===');
  const res = await runCommand('vitest', npxCmd, ['vitest', 'run'], { stream: true });
  if (res.code !== 0) {
    console.error(`\nStage 2 FAILED in ${formatSec(res.durationMs)}.`);
    process.exit(res.code);
  }
  console.log(`Stage 2 PASSED in ${formatSec(res.durationMs)}`);
  return res.durationMs;
}

async function runStage3BuildAndSmoke() {
  console.log('\n=== Stage 3: vite build -> build-electron -> smoke (single pass) ===');
  const stageStart = Date.now();

  const steps = [
    ['vite build', npxCmd, ['vite', 'build']],
    ['build-electron', nodeCmd, ['scripts/build-electron.mjs']],
    ['smoke', nodeCmd, ['scripts/smoke.mjs']],
  ];

  for (const [label, cmd, args] of steps) {
    const res = await runCommand(label, cmd, args, { stream: true });
    if (res.code !== 0) {
      console.error(`\nStage 3 (${label}) FAILED in ${formatSec(res.durationMs)}.`);
      process.exit(res.code);
    }
    console.log(`  [PASS] ${label} (${formatSec(res.durationMs)})`);
  }

  const stageMs = Date.now() - stageStart;
  console.log(`Stage 3 PASSED in ${formatSec(stageMs)}`);
  return stageMs;
}

async function main() {
  const totalStart = Date.now();
  const s1 = await runStage1Parallel();
  const s2 = await runStage2Tests();
  const s3 = await runStage3BuildAndSmoke();
  const totalMs = Date.now() - totalStart;

  console.log('\n=== VERIFY GATE SUMMARY ===');
  console.log(`  Stage 1 (typecheck + lint + colors + wording): ${formatSec(s1)}`);
  console.log(`  Stage 2 (vitest full suite):                   ${formatSec(s2)}`);
  console.log(`  Stage 3 (vite build + electron + smoke):       ${formatSec(s3)}`);
  console.log(`  TOTAL ELAPSED:                                 ${formatSec(totalMs)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
