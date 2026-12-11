import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LedgerRef } from '../../../scan-engine/src/core/types';
import type { VoucherEntry } from '../../types';
import { buildCommand, type ParsedCommand } from '../../../voice-engine/src/intents/command';
import { matchSpokenParty, type LedgerCandidate } from '../../../voice-engine/src/entities/matchLedger';
import { buildConfirmCard } from '../../../voice-engine/src/confirmCard/confirmCard';
import { checkSafety } from '../../../voice-engine/src/confirmCard/safety';
import { executeVoiceQuery, fetchVoiceContext } from '../../services/scanAndVoiceService';
import { friendlyError, parseTypedAmountPaise } from './voiceHelpers';
import { runVoiceCommand, type VoiceOutcome } from './voiceRunner';
import { mergeVoiceFollowUp } from './voiceFollowUp';
import {
  DEFAULT_VOICE_PREFS,
  loadVoicePrefs,
  saveVoicePrefs,
  speakOfflineAnswer,
  type VoiceAssistantPrefs,
} from './voicePrefs';

export type VoiceStatus = 'idle' | 'transcribing' | 'understanding' | 'answer' | 'choose_party' | 'confirm' | 'error';

export interface VoiceLedger { id: string; name: string; groupName?: string }
export interface VoiceVoucherPreset {
  partyLedgerId: string;
  entries?: VoucherEntry[];
}
export type OpenVoucherModalFn = (
  type: 'Receipt' | 'Payment',
  voucherId: undefined,
  prefill: VoiceVoucherPreset
) => void;

export interface UseVoiceAssistantArgs {
  currentDate: string;
  ledgers: VoiceLedger[];
  openVoucherModal: OpenVoucherModalFn;
}

type Shown = Exclude<VoiceOutcome, { kind: 'error' }> | null;

function findCashOrBankLedger(ledgers: VoiceLedger[], mode: string | null | undefined): VoiceLedger | undefined {
  const m = (mode || 'cash').toLowerCase();
  if (m === 'bank' || m === 'upi' || m === 'cheque' || m === 'neft' || m === 'rtgs') {
    return ledgers.find((l) => (l.groupName || '').toLowerCase() === 'bank accounts')
      || ledgers.find((l) => /\bbank\b/i.test(l.name));
  }
  return ledgers.find((l) => (l.groupName || '').toLowerCase() === 'cash-in-hand')
    || ledgers.find((l) => /\bcash\b/i.test(l.name));
}

export function useVoiceAssistant({ currentDate, ledgers, openVoucherModal }: UseVoiceAssistantArgs) {
  const [inputText, setInputText] = useState('');
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [shown, setShown] = useState<Shown>(null);
  const [error, setError] = useState<{ message: string; hints: string[] } | null>(null);
  const [typedConfirm, setTypedConfirm] = useState('');
  const [contextRefs, setContextRefs] = useState<LedgerRef[]>([]);
  const [contextNotice, setContextNotice] = useState('');
  const [prefs, setPrefs] = useState<VoiceAssistantPrefs>(DEFAULT_VOICE_PREFS);
  const [whisperReady, setWhisperReady] = useState<{ ok: boolean; reason?: string }>({ ok: true });
  const recentCommands = useRef<Array<{ intent: string; party: string | null; amount: number | null; at: number }>>([]);
  const lastSuccessfulCommandText = useRef<string | null>(null);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const runId = useRef(0);

  useEffect(() => {
    void loadVoicePrefs().then(setPrefs);
  }, []);

  useEffect(() => {
    const voiceBridge = (window as any).lekhaVoice;
    if (!voiceBridge?.ready) {
      setWhisperReady({ ok: false, reason: 'Offline voice engine bridge not loaded.' });
      return;
    }
    voiceBridge.ready({ model: prefs.model })
      .then((res: { ok: boolean; reason?: string }) => setWhisperReady(res))
      .catch((e: unknown) => setWhisperReady({ ok: false, reason: friendlyError(e) }));
  }, [prefs.model]);

  useEffect(() => {
    let alive = true;
    setContextNotice('');
    fetchVoiceContext(currentDate)
      .then((ctx: { ledgers?: LedgerRef[] } | null) => {
        if (alive && ctx?.ledgers) setContextRefs(ctx.ledgers);
      })
      .catch((e: unknown) => {
        if (alive) {
          setContextNotice(`Could not load the ledger list from the books, so the ledgers already open in the app are used. ${friendlyError(e)}`);
        }
      });
    return () => { alive = false; };
  }, [currentDate]);

  const refs = useMemo<LedgerRef[]>(
    () => contextRefs.length
      ? contextRefs
      : ledgers.map((l) => ({ id: l.id, name: l.name, groupName: l.groupName || 'Sundry Debtors' })),
    [contextRefs, ledgers]
  );

  const updatePrefs = useCallback(async (patch: Partial<VoiceAssistantPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
    await saveVoicePrefs(patch);
  }, []);

  const submit = useCallback(async (raw?: string, chosenParty?: LedgerCandidate) => {
    const rawTrimmed = (raw ?? inputText).trim();
    if (shown?.kind === 'confirm' && /^(?:yes|haan|ha|confirm|ok|okay)$/i.test(rawTrimmed)) {
      openDraft();
      return;
    }
    const text = mergeVoiceFollowUp(lastSuccessfulCommandText.current, rawTrimmed);
    const myRun = ++runId.current;
    setTypedConfirm('');
    setShown(null);
    setError(null);
    setStatus('understanding');
    const outcome = await runVoiceCommand(text, {
      today: currentDate,
      refs,
      parse: (t) => buildCommand(t, { today: currentDate }),
      matchParty: matchSpokenParty,
      buildCard: buildConfirmCard,
      runQuery: executeVoiceQuery,
      chosenParty: chosenParty ?? null,
    });
    if (myRun !== runId.current) return;
    if (outcome.kind === 'cleared') {
      setInputText('');
      setStatus('idle');
    } else if (outcome.kind === 'error') {
      setError({ message: outcome.message, hints: outcome.hints });
      setStatus('error');
    } else if (outcome.kind === 'choose_party') {
      setShown(outcome);
      setStatus('choose_party');
    } else {
      lastSuccessfulCommandText.current = text;
      setCommandHistory((prev) => [text, ...prev.filter((x) => x !== text)].slice(0, 10));
      setShown(outcome);
      setStatus(outcome.kind === 'confirm' ? 'confirm' : 'answer');
      if (outcome.kind === 'answer' && prefs.readAloud) {
        speakOfflineAnswer(outcome.fullText);
      }
      if (outcome.kind === 'confirm') {
        recentCommands.current.push({
          intent: outcome.cmd.intent,
          party: outcome.match.best?.ledgerName ?? null,
          amount: typeof outcome.cmd.slots.amount?.value === 'number' ? outcome.cmd.slots.amount.value : null,
          at: Date.now(),
        });
      }
    }
  }, [currentDate, inputText, prefs.readAloud, refs]);

  const transcribeAndSubmit = useCallback(async (pcmBytes: Uint8Array) => {
    const voiceBridge = (window as any).lekhaVoice;
    if (!voiceBridge?.transcribe) {
      setError({
        message: 'Offline voice model not installed. Typing works. See Help > Voice setup.',
        hints: ['Place whisper-cli.exe and ggml-base.bin inside resources/whisper/'],
      });
      setStatus('error');
      return;
    }
    const myRun = ++runId.current;
    setStatus('transcribing');
    setError(null);
    try {
      const hintWords = refs.slice(0, 60).map((r) => r.name);
      const res = await voiceBridge.transcribe({
        pcmBytes,
        language: prefs.language,
        model: prefs.model,
        hintWords,
      });
      if (myRun !== runId.current) return;
      if (!res?.success) {
        const msg = String(res?.error || '');
        const isNotInstalled = /not found|not installed/i.test(msg);
        setError({
          message: isNotInstalled
            ? 'Offline voice model not installed. Typing works. See Help > Voice setup.'
            : msg || 'Could not understand the recording.',
          hints: isNotInstalled ? ['Expected folder: resources/whisper/whisper-cli.exe and resources/whisper/models/ggml-base.bin'] : [],
        });
        setStatus('error');
        return;
      }
      const transcript = String(res.text || '').trim();
      if (!transcript) {
        setError({ message: 'No speech detected in the recording. Please speak clearly and try again.', hints: [] });
        setStatus('error');
        return;
      }
      setInputText(transcript);
      await submit(transcript);
    } catch (e) {
      if (myRun !== runId.current) return;
      setError({ message: friendlyError(e), hints: [] });
      setStatus('error');
    }
  }, [prefs.language, prefs.model, refs, submit]);

  const selectCandidate = useCallback((candidate: LedgerCandidate) => {
    void submit(inputText, candidate);
  }, [inputText, submit]);

  const runExample = useCallback((example: string) => {
    setInputText(example);
    void submit(example);
  }, [submit]);

  const clear = useCallback(() => {
    runId.current++;
    setInputText('');
    setTypedConfirm('');
    setShown(null);
    setError(null);
    setStatus('idle');
  }, []);

  const confirm = shown?.kind === 'confirm' ? shown : null;
  const safety = useMemo(
    () => confirm
      ? checkSafety({
          cmd: confirm.cmd,
          recentCommands: recentCommands.current.slice(0, -1),
          nowMs: Date.now(),
          typedAmountConfirmation: parseTypedAmountPaise(typedConfirm),
        })
      : null,
    [confirm, typedConfirm]
  );
  const safetyOk = safety === null ? true : safety.ok;

  const openDraft = useCallback(() => {
    if (!confirm || !safetyOk) return;
    const type = confirm.card.voucherType;
    if (type !== 'Receipt' && type !== 'Payment') return;
    const bestId = confirm.match.best?.ledgerId;
    const wanted = (confirm.card.partyName || '').toLowerCase();
    const ledger = ledgers.find((l) => (bestId ? l.id === bestId : l.name.toLowerCase() === wanted));
    if (!ledger) {
      setError({ message: `I could not find the ledger '${confirm.card.partyName || ''}' in the open books, so the voucher screen was not opened.`, hints: [] });
      setStatus('error');
      return;
    }
    const amt = confirm.card.amountPaise ?? 0;
    const modeLedger = findCashOrBankLedger(ledgers, confirm.card.mode);
    const entries: VoucherEntry[] | undefined = amt > 0
      ? (type === 'Receipt'
          ? [
              { id: 'voice_dr', ledgerId: modeLedger?.id || '', ledgerName: modeLedger?.name || 'Cash', type: 'Dr', amountPaise: amt },
              { id: 'voice_cr', ledgerId: ledger.id, ledgerName: ledger.name, type: 'Cr', amountPaise: amt },
            ]
          : [
              { id: 'voice_dr', ledgerId: ledger.id, ledgerName: ledger.name, type: 'Dr', amountPaise: amt },
              { id: 'voice_cr', ledgerId: modeLedger?.id || '', ledgerName: modeLedger?.name || 'Cash', type: 'Cr', amountPaise: amt },
            ])
      : undefined;

    openVoucherModal(type, undefined, { partyLedgerId: ledger.id, entries });
  }, [confirm, ledgers, openVoucherModal, safetyOk]);

  return {
    inputText, setInputText, status,
    answer: shown?.kind === 'answer' ? shown : null,
    partyChoice: shown?.kind === 'choose_party' ? shown : null,
    confirm, error, contextNotice, typedConfirm, setTypedConfirm,
    safety, safetyOk, prefs, whisperReady,
    updatePrefs, submit, transcribeAndSubmit, selectCandidate, runExample, clear, openDraft,
  };
}
