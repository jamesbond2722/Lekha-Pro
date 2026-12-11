import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, Users } from 'lucide-react';
import { formatPaise } from '../../shared/money';
import { isoToDisplayDate } from './voiceHelpers';
import type { useVoiceAssistant } from './useVoiceAssistant';

type VoiceState = ReturnType<typeof useVoiceAssistant>;

export interface VoiceResultCardProps {
  state: Pick<
    VoiceState,
    | 'status'
    | 'answer'
    | 'partyChoice'
    | 'confirm'
    | 'error'
    | 'contextNotice'
    | 'typedConfirm'
    | 'setTypedConfirm'
    | 'safety'
    | 'safetyOk'
    | 'selectCandidate'
    | 'openDraft'
  >;
}

export const VoiceResultCard: React.FC<VoiceResultCardProps> = ({ state }) => {
  const {
    status, answer, partyChoice, confirm, error, contextNotice,
    typedConfirm, setTypedConfirm, safety, safetyOk, selectCandidate, openDraft,
  } = state;
  const card = confirm?.card ?? null;

  return (
    <div className="space-y-3">
      {contextNotice && (
        <div role="status" className="px-3 py-2 rounded text-xs text-warning bg-warning/10">{contextNotice}</div>
      )}

      {status === 'idle' && (
        <p className="text-xs text-fg-muted">Speak or type a question or Receipt / Payment command, then press Enter.</p>
      )}

      {(status === 'transcribing' || status === 'understanding') && (
        <div role="status" className="flex items-center gap-2 text-xs text-fg-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          {status === 'transcribing' ? 'Transcribing speech offline...' : 'Understanding your command...'}
        </div>
      )}

      {status === 'error' && error && (
        <div role="alert" className="p-3 rounded border border-line bg-danger/10 text-danger text-xs space-y-1">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error.message}</span>
          </div>
          {error.hints.map((h, i) => (
            <div key={i} className="pl-6 text-fg-secondary">{h}</div>
          ))}
        </div>
      )}

      {status === 'choose_party' && partyChoice && (
        <div className="bg-surface border border-line rounded-lg p-3.5 space-y-2">
          <div className="text-xs font-semibold text-fg flex items-center gap-1.5">
            <Users className="w-4 h-4 text-accent" />
            <span>Multiple ledgers match &ldquo;{partyChoice.typedParty}&rdquo;. Choose one:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {partyChoice.candidates.map((c) => (
              <button
                key={c.ledgerId}
                type="button"
                onClick={() => selectCandidate(c)}
                className="px-3 py-1.5 rounded border border-line bg-app hover:bg-accent hover:text-accent-fg text-xs font-medium"
              >
                {c.ledgerName} <span className="text-[10px] opacity-75">({c.group})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {status === 'answer' && answer && (
        <div className="bg-surface border border-line rounded-lg p-4 space-y-2">
          <div className="text-xs text-fg-muted">{answer.title}</div>
          <div className="text-xl font-bold text-accent">{answer.amountText}</div>
          {answer.rows && answer.rows.length > 0 && (
            <ul className="pt-2 border-t border-line space-y-1 text-xs">
              {answer.rows.map((r, i) => (
                <li key={i} className="flex items-center justify-between py-0.5">
                  <span className="text-fg">{i + 1}. {r.name}</span>
                  <span className="font-semibold tabular-nums">{r.amountText}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {status === 'confirm' && card && (
        <div className="bg-surface border border-line rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-accent">{card.voucherType} - please confirm</div>
              <div className="text-xs text-fg-muted">
                Party: <strong>{card.partyName || '(Select party)'}</strong> | Mode: <strong>{card.mode || '(Select cash/bank)'}</strong> | Date: <strong>{isoToDisplayDate(card.dateIso ?? '')}</strong>
              </div>
            </div>
            <div className="text-right">
              <div className="text-base font-bold text-fg">
                {card.amountPaise !== null ? formatPaise(card.amountPaise) : '(missing)'}
              </div>
              <div className="text-[11px] text-fg-muted">{card.amountWords}</div>
            </div>
          </div>

          {safety?.warnings.map((w, i) => (
            <div key={i} className="p-2 rounded bg-warning/10 text-warning text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}

          {card.blocks.map((b, i) => (
            <div key={i} className="p-2 rounded bg-danger/10 text-danger text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{b}</span>
            </div>
          ))}

          {!safetyOk && (
            <label className="flex items-center gap-2 text-xs">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
              <span>Re-type the amount in rupees to confirm:</span>
              <input
                type="text"
                inputMode="decimal"
                value={typedConfirm}
                onChange={(e) => setTypedConfirm(e.target.value)}
                aria-label="Re-type the amount in rupees"
                className="w-32 rounded border border-line bg-app px-2 py-1 text-xs"
              />
            </label>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-line">
            <span className="text-xs text-fg-muted flex items-center gap-1">
              {card.canPost ? <CheckCircle2 className="w-4 h-4 text-accent" /> : <AlertTriangle className="w-4 h-4 text-warning" />}
              {card.canPost ? 'Nothing is posted from here. Open the voucher screen to review it.' : 'Review the flagged items before opening the voucher screen.'}
            </span>
            <button
              type="button"
              disabled={!safetyOk}
              onClick={openDraft}
              className="px-3.5 py-2 rounded bg-accent text-accent-fg text-xs font-semibold disabled:opacity-50"
            >
              Open voucher draft
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
