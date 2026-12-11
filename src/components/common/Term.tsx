import React from 'react';
import { lookupGlossaryTerm } from '../../content/glossary';

interface TermProps {
  /** Full name or short form from src/content/glossary.ts */
  name: string;
  /** Set true on first appearance on a screen to spell out "Full Name (SHORT)" */
  spellOut?: boolean;
  children?: React.ReactNode;
}

/**
 * Wraps an accounting term or abbreviation so the owner sees the full name on
 * first use and a plain-English meaning on hover/focus.
 */
export const Term: React.FC<TermProps> = ({ name, spellOut = false, children }) => {
  const entry = lookupGlossaryTerm(name);
  const label = children ?? (
    spellOut && entry?.shortForm
      ? `${entry.term} (${entry.shortForm})`
      : entry?.term || name
  );

  if (!entry) {
    return <span>{label}</span>;
  }

  return (
    <abbr
      title={`${entry.term}: ${entry.meaning}`}
      className="no-underline border-b border-dotted border-fg-muted cursor-help"
    >
      {label}
    </abbr>
  );
};
