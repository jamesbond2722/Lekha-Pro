import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Mic, RotateCcw, Send, Sparkles, Volume2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { openLedger } from '../../utils/openLedger';
import { getDbBridge } from '../../services/dbBridge';
import { backupService } from '../../services/backupService';
import { executeVoiceQuery } from '../../services/scanAndVoiceService';
import {
  INITIAL_DIALOG_STATE,
  processChatTurn,
  type ChatVoucherDraft,
  type DialogState
} from '../../../voice-engine/src/chat/dialogManager';
import {
  detectExpandedChatIntent,
  findLedgerCandidates,
  type ChatLedgerRef
} from '../../../voice-engine/src/chat/chatEnhancements';
import { MicControls } from './MicControls';
import { useMicCapture } from './useMicCapture';
import { useVoiceAssistant } from './useVoiceAssistant';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  draft?: ChatVoucherDraft;
  postedVoucher?: { id: string; voucherType: string; label: string; undone?: boolean };
  disambiguate?: { rawParty: string; candidates: ChatLedgerRef[]; draft: ChatVoucherDraft };
  ledgerMatch?: { id: string; name: string };
}

const QUICK_CHIPS = [
  'received 5000 from Sanjay in cash',
  'cash balance',
  'who owes me',
  'journal: rent 10000 debit, cash credit'
];

export const VoiceAssistantView: React.FC = () => {
  const { currentDate, ledgers, vouchers, openVoucherModal, openTab, refreshData } = useApp();
  const voice = useVoiceAssistant({ currentDate, ledgers, openVoucherModal });
  const mic = useMicCapture();
  const lastSubmittedRef = useRef<unknown>(null);

  const [dialogState, setDialogState] = useState<DialogState>(INITIAL_DIALOG_STATE);
  const [lastPostedId, setLastPostedId] = useState<string | null>(null);
  const [postingId, setPostingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Type or speak an entry or audit question. Nothing posts until you press Confirm (Enter).'
    }
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleUndoPosted = async (voucherId: string, msgId?: string) => {
    const db = getDbBridge();
    if (!db?.cancelVoucher) return;
    const res = await db.cancelVoucher(voucherId, 'Undone from Entry Chat', 'owner');
    if (res?.success !== false) {
      await refreshData?.();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.postedVoucher
            ? { ...m, postedVoucher: { ...m.postedVoucher, undone: true } }
            : m
        )
      );
      setMessages((prev) => [
        ...prev,
        { id: `a_undo_${Date.now()}`, role: 'assistant', text: 'Cancelled that voucher and restored your books.' }
      ]);
    }
  };

  const handleDirectPost = async (draft: ChatVoucherDraft, msgId: string) => {
    const db = getDbBridge();
    const resolvedEntries = draft.lines.map((l) => {
      const res = findLedgerCandidates(l.ledgerName, ledgers as ChatLedgerRef[]);
      return { line: l, match: res };
    });

    const ambiguous = resolvedEntries.find((r) => r.match.kind === 'ambiguous');
    if (ambiguous) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_dis_${Date.now()}`,
          role: 'assistant',
          text: `Multiple ledgers match "${ambiguous.line.ledgerName}". Pick one:`,
          disambiguate: { rawParty: ambiguous.line.ledgerName, candidates: ambiguous.match.candidates, draft }
        }
      ]);
      return;
    }

    const missing = resolvedEntries.find((r) => !r.match.matched);
    if (!db?.postVoucher || missing) {
      // Fall back to prefilled voucher modal so user can pick/create the missing ledger
      openVoucherModal?.(draft.voucherType as any, {
        voucherType: draft.voucherType,
        date: draft.date,
        partyName: draft.partyName,
        narration: draft.narration,
        totalAmountPaise: draft.amountPaise,
        entries: resolvedEntries.map((r) => ({
          ledgerId: r.match.matched?.id || '',
          ledgerName: r.match.matched?.name || r.line.ledgerName,
          type: r.line.type,
          amountPaise: r.line.amountPaise
        }))
      } as any);
      return;
    }

    setPostingId(msgId);
    try {
      if (draft.amountPaise >= 10_000_000) {
        await backupService.ensureFreshBackup({ reason: 'entry-chat-high-value', force: false }).catch(() => undefined);
      }
      const res = await db.postVoucher({
        voucherType: draft.voucherType,
        date: draft.date,
        narration: draft.narration,
        entries: resolvedEntries.map((r) => ({
          ledgerId: r.match.matched!.id,
          type: r.line.type,
          amountPaise: r.line.amountPaise
        }))
      });
      if (!res?.success || !res?.voucherId) {
        throw new Error(res?.error || 'Could not post voucher.');
      }
      setLastPostedId(res.voucherId);
      setDialogState(INITIAL_DIALOG_STATE);
      await refreshData?.();
      setMessages((prev) => [
        ...prev,
        {
          id: `a_post_${Date.now()}`,
          role: 'assistant',
          text: `Posted ✓ ${draft.voucherType} of ${formatPaise(draft.amountPaise)}.`,
          postedVoucher: { id: res.voucherId, voucherType: draft.voucherType, label: `${draft.voucherType} #${res.voucherNumber || res.voucherId.slice(0, 6)}` }
        }
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { id: `a_err_${Date.now()}`, role: 'assistant', text: err?.message || 'Posting failed.' }
      ]);
    } finally {
      setPostingId(null);
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    setInput('');
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: trimmed };

    // 1. Expanded offline audit / GST / cancel-last / explain intents
    const expanded = detectExpandedChatIntent(trimmed);
    if (expanded) {
      if (expanded.kind === 'CANCEL_LAST') {
        if (!lastPostedId) {
          setMessages((p) => [...p, userMsg, { id: `a_${Date.now()}`, role: 'assistant', text: 'No voucher posted in this chat session yet.' }]);
        } else {
          setMessages((p) => [...p, userMsg]);
          await handleUndoPosted(lastPostedId);
        }
        return;
      }
      if (expanded.kind === 'EXPLAIN_VOUCHER') {
        const found = (vouchers || []).find((v) => String(v.voucherNumber).toLowerCase() === expanded.voucherNumber.toLowerCase());
        const replyText = found
          ? `${found.voucherType} #${found.voucherNumber} (${found.date}): ${formatPaise(found.totalAmountPaise)} — ${(found.entries || []).map((e) => `${e.type} ${e.ledgerName || e.ledgerId} ${formatPaise(e.amountPaise)}`).join(', ')}.`
          : `Could not find voucher #${expanded.voucherNumber} in loaded books.`;
        setMessages((p) => [...p, userMsg, { id: `a_${Date.now()}`, role: 'assistant', text: replyText }]);
        return;
      }
      if (expanded.kind === 'TOP_DEBTORS' || expanded.kind === 'TOP_CREDITORS') {
        const targetGroup = expanded.kind === 'TOP_DEBTORS' ? 'debtor' : 'creditor';
        const top = (ledgers || [])
          .filter((l: any) => (l.groupName || '').toLowerCase().includes(targetGroup) && Math.abs(l.openingBalancePaise || 0) > 0)
          .sort((a: any, b: any) => Math.abs(b.openingBalancePaise || 0) - Math.abs(a.openingBalancePaise || 0))
          .slice(0, 5);
        const text = top.length
          ? top.map((l: any, i: number) => `${i + 1}. ${l.name}: ${formatPaise(Math.abs(l.openingBalancePaise || 0))}`).join(' · ')
          : `No ${targetGroup}s with non-zero balances found.`;
        setMessages((p) => [...p, userMsg, { id: `a_${Date.now()}`, role: 'assistant', text }]);
        return;
      }
      if (expanded.kind === 'GST_PAYABLE') {
        openTab?.('gstHub', 'GST Returns');
        setMessages((p) => [...p, userMsg, { id: `a_${Date.now()}`, role: 'assistant', text: 'Opening GST Returns & Liability summary…' }]);
        return;
      }
      if (expanded.kind === 'SALES_SUMMARY') {
        const month = currentDate.slice(0, 7);
        const sum = (vouchers || [])
          .filter((v) => !v.isCancelled && v.voucherType === 'Sales' && v.date.startsWith(month))
          .reduce((s, v) => s + (v.totalAmountPaise || 0), 0);
        setMessages((p) => [...p, userMsg, { id: `a_${Date.now()}`, role: 'assistant', text: `Total Sales in ${month}: ${formatPaise(sum)}.` }]);
        return;
      }
    }

    // 2. Standard dialog manager
    const turn = processChatTurn(trimmed, dialogState, currentDate);
    setDialogState(turn.state);

    if (turn.queryIntent) {
      const target = turn.queryIntent.target || '';
      const cand = findLedgerCandidates(target, ledgers as ChatLedgerRef[]);
      try {
        const reply = await executeVoiceQuery({
          intent: turn.queryIntent.kind,
          partyLedgerId: cand.matched?.id,
          itemQuery: target || undefined,
          asOfDate: currentDate
        });
        const formatted = reply.unitText
          ? `${reply.label}: ${reply.unitText}`
          : `${reply.label}: ${formatPaise(Math.abs(reply.amountPaise))} ${reply.amountPaise >= 0 ? 'Dr' : 'Cr'}`;
        setMessages((prev) => [
          ...prev,
          userMsg,
          { id: `a_${Date.now() + 1}`, role: 'assistant', text: formatted, ledgerMatch: cand.matched ? { id: cand.matched.id, name: cand.matched.name } : undefined }
        ]);
      } catch (err: any) {
        setMessages((prev) => [...prev, userMsg, { id: `a_${Date.now() + 1}`, role: 'assistant', text: err?.message || 'Could not fetch live balance.' }]);
      }
      return;
    }

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: `a_${Date.now() + 1}`, role: 'assistant', text: turn.reply, draft: turn.readyDraft }
    ]);
    if (turn.navigateView && openTab) openTab(turn.navigateView as any);
  };

  useEffect(() => {
    if (mic.phase === 'recorded' && mic.recorded && mic.recorded !== lastSubmittedRef.current) {
      lastSubmittedRef.current = mic.recorded;
      void voice.transcribeAndSubmit(new Uint8Array(mic.recorded.pcm.buffer));
    }
  }, [mic.phase, mic.recorded, voice]);

  useEffect(() => {
    if (voice.inputText && voice.status === 'idle') {
      void sendMessage(voice.inputText);
      voice.setInputText('');
    }
  }, [voice.status]);

  return (
    <div className="h-full flex flex-col bg-app text-fg overflow-hidden">
      <div className="px-4 py-2.5 bg-surface border-b border-line flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold text-fg">Entry Chat &amp; Voice Assistant</h1>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-semibold bg-accent-soft text-accent">
                <Sparkles className="w-3 h-3" /> Offline
              </span>
            </div>
            <p className="text-xs text-fg-muted">
              Ask live balance/audit questions or draft &amp; post entries with 1-click Undo.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select aria-label="Speech model" value={voice.prefs.model} onChange={(e) => void voice.updatePrefs({ model: e.target.value as any })} className="rounded border border-line bg-app px-2 py-1 text-xs text-fg">
            <option value="base">Model: Fast (base)</option>
            <option value="small">Model: Accurate (small)</option>
            <option value="large-v3-turbo">Model: Best (large-v3-turbo)</option>
          </select>
          <select aria-label="Speech language" value={voice.prefs.language} onChange={(e) => void voice.updatePrefs({ language: e.target.value as any })} className="rounded border border-line bg-app px-2 py-1 text-xs text-fg">
            <option value="en">Language: English</option>
            <option value="hi">Language: Hindi</option>
            <option value="kn">Language: Kannada</option>
            <option value="auto">Language: Auto</option>
          </select>
          <label className="inline-flex items-center gap-1 cursor-pointer text-fg-muted">
            <input type="checkbox" checked={voice.prefs.readAloud} onChange={(e) => void voice.updatePrefs({ readAloud: e.target.checked })} />
            <Volume2 className="w-3.5 h-3.5" />
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 max-w-3xl w-full mx-auto space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button key={chip} type="button" onClick={() => void sendMessage(chip)} className="px-2.5 py-1 rounded-full border border-line bg-surface hover:border-accent text-xs text-fg-secondary hover:text-fg transition">
              {chip}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm ${m.role === 'user' ? 'bg-accent text-accent-fg' : 'bg-surface border border-line text-fg'}`}>
                <div>{m.text}</div>
                {m.ledgerMatch && Boolean(openTab) && (
                  <button type="button" onClick={() => openLedger(m.ledgerMatch!.id, { openTab, ledgerName: m.ledgerMatch!.name, trail: ['Entry Chat'] })} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                    <span>Open {m.ledgerMatch.name} Ledger</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {m.postedVoucher && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-success">{m.postedVoucher.label}</span>
                    {!m.postedVoucher.undone && (
                      <button type="button" onClick={() => void handleUndoPosted(m.postedVoucher!.id, m.id)} className="inline-flex items-center gap-1 text-warning font-semibold hover:underline">
                        <RotateCcw className="w-3.5 h-3.5" /> Undo
                      </button>
                    )}
                    {m.postedVoucher.undone && <span className="text-fg-muted italic">(Undone)</span>}
                  </div>
                )}
                {m.disambiguate && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.disambiguate.candidates.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const fixedDraft: ChatVoucherDraft = {
                            ...m.disambiguate!.draft,
                            partyName: c.name,
                            lines: m.disambiguate!.draft.lines.map((ln) =>
                              ln.ledgerName.toLowerCase() === m.disambiguate!.rawParty.toLowerCase()
                                ? { ...ln, ledgerName: c.name }
                                : ln
                            )
                          };
                          void handleDirectPost(fixedDraft, m.id);
                        }}
                        className="px-2.5 py-1 rounded border border-accent bg-accent-soft text-accent text-xs font-semibold hover:bg-accent hover:text-accent-fg transition"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {m.draft && (
                <div className="mt-2 w-full max-w-md lp-card p-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between border-b border-line pb-1.5">
                    <span className="font-bold text-accent">{m.draft.voucherType} Draft</span>
                    <span className="font-mono text-xs text-fg-muted">{m.draft.date}</span>
                  </div>
                  <div className="space-y-1 text-xs lp-num">
                    {m.draft.lines.map((l, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className={l.type === 'Dr' ? 'text-debit font-semibold' : 'text-credit font-semibold'}>{l.type} {l.ledgerName}</span>
                        <span className="font-semibold text-fg">{formatPaise(l.amountPaise)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-1.5 border-t border-line flex justify-end gap-2">
                    <button type="button" onClick={() => void sendMessage('cancel')} className="lp-btn-secondary text-xs">
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                    <button type="button" disabled={postingId === m.id} onClick={() => void handleDirectPost(m.draft!, m.id)} className="lp-btn-primary text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {postingId === m.id ? 'Posting…' : 'Confirm & Post'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void sendMessage(input); }} className="p-3 bg-surface border-t border-line">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center gap-2">
          <MicControls mic={mic} />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Try 'who owes me', 'sales this month', or 'received 5000 from Sanjay in cash'"
            className="lp-input flex-1 min-w-[220px] text-sm"
          />
          <button type="submit" className="lp-btn-primary text-xs px-3.5 py-2">
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};
