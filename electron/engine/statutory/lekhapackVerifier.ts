/**
 * electron/engine/statutory/lekhapackVerifier.ts
 * ---------------------------------------------------------------------------
 * Phase 5A Offline Cryptographic Pack Verifier (Part B / Section 6.2.6):
 *   - Uses Node built-in `node:crypto` (Ed25519 signature + SHA-256 digest)
 *     with zero external libraries and zero network calls.
 *   - Rejects unsigned, tampered, schema-invalid, or out-of-order `.lekhapack`
 *     files before any database write occurs.
 * ---------------------------------------------------------------------------
 */

import { createHash, verify } from 'node:crypto';
import type { StatutoryDomain, StatutoryValueType } from './statutoryMasterEngine';

export const MAX_LEKHAPACK_BYTES = 2 * 1024 * 1024; // 2 MB hard safety cap

export interface LekhaPackEntry {
  key: string;
  domain: StatutoryDomain;
  label: string;
  valueType: StatutoryValueType;
  valueRaw: string;
  unit: string;
  legalReference: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  sourceNote?: string;
  linkedTargets?: string[];
}

export interface LekhaPackEnvelope {
  header: {
    packId: string;
    schemaVersion: '1.0';
    packVersion: string;
    publisher: string;
    releaseDate: string;
    appliesFrom: string;
    minAppVersion: string;
    releaseNotes: {
      en: string;
      hi?: string;
      kn?: string;
    };
  };
  entries: LekhaPackEntry[];
  sha256Digest: string;
  signatureBase64: string;
}

export interface PackVerificationResult {
  ok: boolean;
  code?:
    | 'FILE_TOO_LARGE'
    | 'INVALID_JSON'
    | 'INVALID_SCHEMA'
    | 'UNSIGNED_PACK'
    | 'CHECKSUM_MISMATCH'
    | 'INVALID_SIGNATURE'
    | 'OUT_OF_ORDER_VERSION';
  error?: string;
  pack?: LekhaPackEnvelope;
}

export function canonicalizePackBody(pack: Pick<LekhaPackEnvelope, 'header' | 'entries'>): string {
  return JSON.stringify({ header: pack.header, entries: pack.entries });
}

export function computePackSha256(pack: Pick<LekhaPackEnvelope, 'header' | 'entries'>): string {
  return createHash('sha256').update(canonicalizePackBody(pack), 'utf8').digest('hex');
}

export function verifyLekhaPack(
  rawJsonText: string,
  publicKeyPem: string,
  currentInstalledVersion?: string | null,
): PackVerificationResult {
  if (Buffer.byteLength(rawJsonText, 'utf8') > MAX_LEKHAPACK_BYTES) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      error: 'Statutory update file exceeds the 2 MB safety limit.',
    };
  }

  let parsed: Partial<LekhaPackEnvelope>;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return {
      ok: false,
      code: 'INVALID_JSON',
      error: 'The selected file is not a valid .lekhapack JSON update file.',
    };
  }

  if (
    !parsed ||
    !parsed.header ||
    parsed.header.schemaVersion !== '1.0' ||
    !parsed.header.packId ||
    !parsed.header.packVersion ||
    !Array.isArray(parsed.entries)
  ) {
    return {
      ok: false,
      code: 'INVALID_SCHEMA',
      error: 'Update file is missing required header fields or entries.',
    };
  }

  if (!parsed.signatureBase64 || !parsed.sha256Digest) {
    return {
      ok: false,
      code: 'UNSIGNED_PACK',
      error: 'Rejected for safety: this update file is not digitally signed by LekhaPro.',
    };
  }

  const envelope = parsed as LekhaPackEnvelope;
  const expectedDigest = computePackSha256(envelope);
  if (expectedDigest !== envelope.sha256Digest) {
    return {
      ok: false,
      code: 'CHECKSUM_MISMATCH',
      error: 'Rejected for safety: update file contents were modified or corrupted (checksum mismatch).',
    };
  }

  try {
    const isValidSig = verify(
      null,
      Buffer.from(canonicalizePackBody(envelope), 'utf8'),
      publicKeyPem,
      Buffer.from(envelope.signatureBase64, 'base64'),
    );
    if (!isValidSig) {
      return {
        ok: false,
        code: 'INVALID_SIGNATURE',
        error: 'Rejected for safety: digital signature verification failed.',
      };
    }
  } catch {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      error: 'Rejected for safety: could not verify digital signature.',
    };
  }

  if (
    currentInstalledVersion &&
    envelope.header.packVersion.localeCompare(currentInstalledVersion, undefined, { numeric: true }) < 0
  ) {
    return {
      ok: false,
      code: 'OUT_OF_ORDER_VERSION',
      error: `Update pack version (${envelope.header.packVersion}) is older than your current version (${currentInstalledVersion}).`,
    };
  }

  return { ok: true, pack: envelope };
}
