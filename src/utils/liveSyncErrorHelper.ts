/** Formats low-level IPC / JS / V8 / SQLite sync errors into plain English for accountants. */
export function formatHumanSyncError(rawInput: unknown): { message: string; canRetrySmaller: boolean } {
  const raw = String((rawInput as any)?.message || rawInput || '').trim();
  if (/Invalid string length|string longer than|ERR_STRING_TOO_LONG|CHUNK_TOO_LARGE|too much XML|too big|too large/i.test(raw)) {
    return {
      message:
        'This company has too much data to transfer in one piece. Click "Retry in Smaller Batches" below to pull accounts and vouchers safely week by week.',
      canRetrySmaller: true
    };
  }
  if (/ETIMEDOUT|timed out|too long to reply/i.test(raw)) {
    return {
      message:
        'The desktop server took too long to answer. Click "Retry in Smaller Batches" below to pull shorter date ranges.',
      canRetrySmaller: true
    };
  }
  if (/ECONNREFUSED|ECONNRESET|socket hang up/i.test(raw)) {
    return {
      message: 'Could not reach the other accounting software on this PC. Make sure it is open with XML/ODBC enabled on that port.',
      canRetrySmaller: false
    };
  }
  if (/SQLITE_/i.test(raw)) {
    return {
      message: 'Could not save imported records cleanly into SQLite. Check free disk space and retry.',
      canRetrySmaller: false
    };
  }
  return {
    message: raw || 'Could not pull data from local accounting software.',
    canRetrySmaller: false
  };
}
