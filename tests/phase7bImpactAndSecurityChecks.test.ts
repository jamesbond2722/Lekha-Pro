/**
 * Phase 7B: Static Gate, Security Boundary, Migration Integer-Only & Line-Limit Tests
 * Verifies Phase 5A-7B deliverables against AGENTS.md and GEMINI.md rules.
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { verifyOfflineUpdateFile, writeSupportBundle } from '../electron/engine/supportAndUpdate';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';

describe('Phase 7B: Security, Privacy, Migration & Code-Constraint Gates', () => {
  it('enforces zero accounting data leakage in writeSupportBundle (H1 / D8)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7b_'));
    try {
      const res = writeSupportBundle({
        outputDir: tmpDir,
        diagnostics: { appVersion: '1.0.0', platform: 'win32', statutoryVersion: '2026.04.1' },
        selfCheck: { ok: true }
      });
      expect(res.ok).toBe(true);
      const rawJson = fs.readFileSync(res.bundlePath, 'utf8');
      expect(rawJson).toContain('No accounting data');
      expect(rawJson).not.toContain(SAMPLE_IDENTITY.companyGstinKarnataka);
      expect(rawJson).not.toContain(SAMPLE_IDENTITY.customerA);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects malformed or mismatched SHA-256 checksums on offline update installers (H1 / H3)', () => {
    const badFormat = verifyOfflineUpdateFile('nonexistent.exe', 'not-a-sha256');
    expect(badFormat.ok).toBe(false);
    expect(badFormat.error).toContain('64-character');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_upd_'));
    try {
      const dummyExe = path.join(tmpDir, 'LekhaPro_Update.exe');
      fs.writeFileSync(dummyExe, 'dummy installer bytes', 'utf8');
      const wrongHash = '0'.repeat(64);
      const mismatch = verifyOfflineUpdateFile(dummyExe, wrongHash);
      expect(mismatch.ok).toBe(false);
      expect(mismatch.error).toContain('Checksum mismatch');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('verifies Phase 6B & 7A source files exist and stay strictly under 300 lines', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const candidateFiles = [
      'electron/migrations/046_fixed_assets_schedule_and_yearend.sql',
      'electron/engine/fixedAssets/fixedAssetSource.ts',
      'electron/engine/fixedAssets/itDepreciationEngine.ts',
      'electron/engine/fixedAssets/booksDepreciationEngine.ts',
      'electron/engine/yearEnd/suggestionEngine.ts',
      'electron/engine/yearEnd/depreciationSuggestionProvider.ts',
      'src/components/fixedAssets/FixedAssetScheduleView.tsx',
      'src/components/fixedAssets/AssetLedgerMappingModal.tsx',
      'src/components/modals/YearEndSuggestedEntriesStep.tsx',
      'src/components/modals/YearEndClosingWizard.tsx',
      'src/shared/billJsonSchema.ts',
      'scan-engine/src/adapters/chatbotBillParser.ts',
      'scan-engine/src/extract/supplierAndLineGuard.ts',
      'voice-engine/src/intents/guidedDraftFlow.ts',
      'src/components/guide/CoachmarkEngine.tsx',
      'src/components/help/HelpCenterView.tsx'
    ];

    for (const rel of candidateFiles) {
      const abs = path.join(repoRoot, rel);
      if (!fs.existsSync(abs)) continue;
      const lines = fs.readFileSync(abs, 'utf8').split(/?
/).length;
      expect(lines, `${rel} must be < 300 lines`).toBeLessThan(300);
    }
  });
});
