import React, { useEffect, useRef } from 'react';
import { Send } from 'lucide-react';

export const VOICE_EXAMPLES = [
  'what is the cash balance',
  'how much does Sample Customer A owe',
  'received 5000 from Sample Customer A in cash today',
  'paid 2500 to Suppliers by bank today',
];

export interface VoiceCommandBarProps {
  value: string;
  busy: boolean;
  onChange: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onExample: (text: string) => void;
  /** Extra row under the text box (microphone controls). */
  extra?: React.ReactNode;
}

export const VoiceCommandBar: React.FC<VoiceCommandBarProps> = ({ value, busy, onChange, onSubmit, onClear, onExample, extra }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!busy) onSubmit(); // Enter and Ctrl+Enter both send
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClear();
    }
  };

  return (
    <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Type a command"
          placeholder='Try: "received 5000 from Sample Customer A in cash" or "what is the cash balance"'
          className="flex-1 rounded border border-line bg-app px-3 py-2 text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={onSubmit}
          className="px-3.5 py-2 rounded bg-accent text-accent-fg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </div>
      {extra}
      <div className="flex flex-wrap gap-1.5">
        {VOICE_EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            tabIndex={-1}
            disabled={busy}
            onClick={() => onExample(ex)}
            className="px-2 py-1 rounded border border-line bg-app hover:bg-surface-subtle text-[11px] text-fg-secondary disabled:opacity-50"
          >
            {ex}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-fg-muted">Enter or Ctrl+Enter sends. Esc clears.</p>
    </div>
  );
};
