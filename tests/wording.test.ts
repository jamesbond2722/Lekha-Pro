import { describe, it, expect } from 'vitest';
import { buildGatewayMenuItems } from '../src/components/layout/gatewayMenuItems';
import { SCREEN_TITLES } from '../src/labels';
import { VIEW_SCOPE } from '../src/config/releaseScope';
import { GLOSSARY_TERMS, lookupGlossaryTerm } from '../src/content/glossary';

/**
 * The owner is an accountant, not a software user. Software words that leaked
 * into the interface ("Hub", "Workspace", "Dashboard", "Console") must not
 * come back. This test reads the real menu and the real screen titles.
 */

const BANNED = /\b(Hub|Workspace|Dashboard|Console)\b/;

const noop = () => undefined;
const items = buildGatewayMenuItems('dashboard', noop, noop, noop);

describe('Plain-English wording', () => {
  it('builds a menu to check', () => {
    expect(items.length).toBeGreaterThan(5);
  });

  it('keeps software words out of every menu title, description and section', () => {
    const offenders = items
      .map((item) => `${item.section} | ${item.title} | ${item.desc}`)
      .filter((line) => BANNED.test(line));

    expect(offenders).toEqual([]);
  });

  it('keeps software words out of every screen title', () => {
    const offenders = Object.entries(SCREEN_TITLES)
      .filter(([, title]) => BANNED.test(title))
      .map(([view, title]) => `${view}: ${title}`);

    expect(offenders).toEqual([]);
  });

  it('keeps software words out of the release screen list', () => {
    const offenders = VIEW_SCOPE
      .map((scope) => scope.title)
      .filter((title) => BANNED.test(title));

    expect(offenders).toEqual([]);
  });

  it('calls the GST screen by its plain name everywhere', () => {
    const gstItem = items.find((item) => item.view === 'gstHub');

    expect(gstItem?.title).toBe('GST Returns');
    expect(SCREEN_TITLES.gstHub).toBe('GST Returns');
  });

  it('provides plain-English meanings in the glossary for every key accounting term', () => {
    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(13);
    expect(lookupGlossaryTerm('ITC')?.term).toBe('Input tax credit');
    expect(lookupGlossaryTerm('DCB')?.term).toBe('Demand, Collection and Balance');
    expect(lookupGlossaryTerm('BRS')?.term).toBe('Bank reconciliation');
  });
});
