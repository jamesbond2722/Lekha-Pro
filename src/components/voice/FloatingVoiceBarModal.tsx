import React, { useEffect, useState } from 'react';
import { Mic, ShieldCheck, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useApp } from '../../context/AppContext';
import { VoiceCommandBar } from './VoiceCommandBar';
import { VoiceResultCard } from './VoiceResultCard';
import { MicControls } from './MicControls';
import { useMicCapture } from './useMicCapture';
import { useVoiceAssistant } from './useVoiceAssistant';

interface FloatingVoiceBarModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FloatingVoiceBarModal: React.FC<FloatingVoiceBarModalProps> = ({ isOpen, onClose }) => {
  const { currentDate, ledgers, openVoucherModal, openTab } = useApp();
  const voice = useVoiceAssistant({
    currentDate,
    ledgers,
    openVoucherModal: (type, id, prefill) => {
      onClose();
      openVoucherModal(type, id, prefill);
    },
  });
  const mic = useMicCapture();
  const [lastSubmitted, setLastSubmitted] = useState<unknown>(null);

  useEffect(() => {
    if (!isOpen) {
      mic.cancel();
      return;
    }
  }, [isOpen]);

  useEffect(() => {
    if (mic.phase === 'recorded' && mic.recorded && mic.recorded !== lastSubmitted) {
      setLastSubmitted(mic.recorded);
      void voice.transcribeAndSubmit(new Uint8Array(mic.recorded.pcm.buffer));
    }
  }, [mic.phase, mic.recorded, lastSubmitted, voice]);

  if (!isOpen) return null;

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={() => { mic.cancel(); onClose(); }}
      ariaLabel="Quick Voice & Command Bar"
      maxWidthClass="max-w-2xl"
    >
      <div className="p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-accent" />
            <span className="font-bold text-sm text-fg">Quick Voice &amp; Command Bar</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3" /> Offline - audio never saved
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { onClose(); openTab('voiceAssistant', 'Voice Assistant'); }}
              className="text-accent hover:underline"
            >
              Open Full Screen
            </button>
            <button
              type="button"
              onClick={() => { mic.cancel(); onClose(); }}
              aria-label="Close"
              className="p-1 rounded hover:bg-surface-subtle text-fg-muted"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <VoiceCommandBar
          value={voice.inputText}
          busy={voice.status === 'understanding' || voice.status === 'transcribing'}
          onChange={voice.setInputText}
          onSubmit={() => void voice.submit()}
          onClear={() => { voice.clear(); mic.cancel(); }}
          onExample={voice.runExample}
          extra={<MicControls mic={mic} />}
        />

        <VoiceResultCard state={voice} />
      </div>
    </ModalShell>
  );
};
