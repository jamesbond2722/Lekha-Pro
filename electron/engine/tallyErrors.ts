/**
 * Typed errors for the TallyPrime live connection.
 * Prevents failed batches from silently looking like "0 vouchers".
 */

export type TallyErrorCode =
  | 'UNREACHABLE'
  | 'TIMEOUT'
  | 'TOO_LARGE'
  | 'TALLY_ERROR'
  | 'BAD_RESPONSE'
  | 'CANCELLED';

export class TallyError extends Error {
  code: TallyErrorCode;
  retryable: boolean;
  label: string;

  constructor(code: TallyErrorCode, message: string, opts?: { retryable?: boolean; label?: string }) {
    super(message);
    this.name = 'TallyError';
    this.code = code;
    this.retryable = opts?.retryable ?? (code === 'TIMEOUT' || code === 'BAD_RESPONSE' || code === 'TOO_LARGE');
    this.label = opts?.label ?? '';
  }
}

export function isCancelledError(err: unknown): boolean {
  return err instanceof TallyError && err.code === 'CANCELLED';
}

export function asTallyError(err: unknown, label = ''): TallyError {
  if (err instanceof TallyError) return err;
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? 'Unknown error');
  if (/ECONNREFUSED|ECONNRESET|EPIPE|socket hang up/i.test(msg)) {
    return new TallyError('UNREACHABLE', msg, { retryable: false, label });
  }
  if (/timed out|ETIMEDOUT/i.test(msg)) return new TallyError('TIMEOUT', msg, { label });
  if (/CHUNK_TOO_LARGE|Invalid string length|ERR_STRING_TOO_LONG/i.test(msg)) {
    return new TallyError('TOO_LARGE', msg, { label });
  }
  if (/CANCELLED|cancelled/i.test(msg)) {
    return new TallyError('CANCELLED', msg, { retryable: false, label });
  }
  return new TallyError('BAD_RESPONSE', msg, { label });
}

/** Plain-English text for accountants. No jargon, no raw codes. */
export function describeTallyError(err: unknown, port = 9000): string {
  const e = asTallyError(err);
  switch (e.code) {
    case 'UNREACHABLE':
      return `Could not reach the accounting app on port ${port}. Open TallyPrime -> press F1 (Help) -> Settings -> Connectivity -> Client/Server Configuration -> enable Port ${port}.`;
    case 'TIMEOUT':
      return `TallyPrime on port ${port} stayed busy for too long on one batch. LekhaPro waited for it to become free and will continue with a smaller batch.`;
    case 'TOO_LARGE':
      return 'One batch returned more data than fits in a single response. Switching to smaller batches automatically.';
    case 'TALLY_ERROR':
      return `TallyPrime refused the request: ${e.message}. Check that the exact company is open in TallyPrime.`;
    case 'CANCELLED':
      return 'Live sync was cancelled by user.';
    default:
      return e.message || 'TallyPrime returned an answer that could not be read.';
  }
}
