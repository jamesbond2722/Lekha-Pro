import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface UpdateVerifyResult {
  ok: boolean;
  actualSha256: string;
  expectedSha256: string;
  fileName: string;
  sizeBytes: number;
  error?: string;
}

/** Verifies an offline update installer (.exe) against a published SHA-256 checksum before launching it. */
export function verifyOfflineUpdateFile(filePath: string, expectedSha256: string): UpdateVerifyResult {
  const cleanExpected = (expectedSha256 || '').trim().toLowerCase().replace(/^sha256:/, '');
  if (!/^[a-f0-9]{64}$/.test(cleanExpected)) {
    return {
      ok: false,
      actualSha256: '',
      expectedSha256: cleanExpected,
      fileName: path.basename(filePath || ''),
      sizeBytes: 0,
      error: 'Expected SHA-256 must be a 64-character hexadecimal string.',
    };
  }
  if (!filePath || !fs.existsSync(filePath)) {
    return {
      ok: false,
      actualSha256: '',
      expectedSha256: cleanExpected,
      fileName: path.basename(filePath || ''),
      sizeBytes: 0,
      error: 'Selected update installer file does not exist.',
    };
  }

  const stat = fs.statSync(filePath);
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(65536);
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  const actualSha256 = hash.digest('hex');
  const ok = actualSha256 === cleanExpected;

  return {
    ok,
    actualSha256,
    expectedSha256: cleanExpected,
    fileName: path.basename(filePath),
    sizeBytes: stat.size,
    error: ok ? undefined : 'Checksum mismatch! Do NOT run this installer; download a fresh copy.',
  };
}

/**
 * Writes a privacy-safe support bundle JSON containing ONLY application logs
 * and system diagnostics — strictly ZERO accounting records, party names, or .lekha files.
 */
export function writeSupportBundle(opts: {
  outputDir: string;
  logFilePath?: string | null;
  diagnostics: Record<string, unknown>;
  selfCheck?: Record<string, unknown> | null;
}): { ok: boolean; bundlePath: string; includedLogLines: number } {
  fs.mkdirSync(opts.outputDir, { recursive: true });
  let recentLogs: string[] = [];
  if (opts.logFilePath && fs.existsSync(opts.logFilePath)) {
    try {
      const raw = fs.readFileSync(opts.logFilePath, 'utf8');
      recentLogs = raw.split(/\r?\n/).slice(-400);
    } catch (err) {
      recentLogs = [`[Could not read main.log: ${err instanceof Error ? err.message : String(err)}]`];
    }
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const bundlePath = path.join(opts.outputDir, `LekhaPro_Support_Bundle_${stamp}.json`);
  const payload = {
    generatedAt: new Date().toISOString(),
    privacyNotice: 'Contains diagnostics and application logs only. No accounting data, ledgers, or vouchers are included.',
    diagnostics: opts.diagnostics,
    selfCheck: opts.selfCheck || null,
    recentLogTail: recentLogs,
  };
  fs.writeFileSync(bundlePath, JSON.stringify(payload, null, 2), 'utf8');
  return { ok: true, bundlePath, includedLogLines: recentLogs.length };
}
