import { describe, test, expect } from 'vitest';
import {
  normalizeText, tokenize, normalizeCompanyName, normalizeCompanyNameParts, stripLabelPunctuation,
} from '../../src/core/text.ts';

describe('normalizeText', () => {
  test('D13 Devanagari and Kannada digits become ASCII', () => {
    expect(normalizeText('१२३')).toBe('123');
    expect(normalizeText('೧೨')).toBe('12');
  });
  test('Arabic-Indic and fullwidth digits become ASCII', () => {
    expect(normalizeText('٣٤')).toBe('34');
    expect(normalizeText('１２')).toBe('12');
  });
  test('non-breaking and odd spaces collapse to one space', () => {
    expect(normalizeText('  a  b \t c\n d  ')).toBe('a b c d');
  });
  test('zero-width characters are removed', () => {
    expect(normalizeText('in​voice﻿')).toBe('invoice');
  });
  test('fancy quotes become plain quotes', () => {
    expect(normalizeText('‘a’ “b”')).toBe('\'a\' "b"');
  });
  test('empty and only-space strings', () => {
    expect(normalizeText('')).toBe('');
    expect(normalizeText('     ')).toBe('');
  });
  test('very long text stays fast and correct', () => {
    const t = 'ab '.repeat(50000);
    expect(normalizeText(t).length).toBe(149999);
  });
  test('is idempotent', () => {
    const once = normalizeText(' १ a b ');
    expect(normalizeText(once)).toBe(once);
  });
});

describe('tokenize', () => {
  test('splits on punctuation and lowercases', () => {
    expect(tokenize('Sri-Ganesh Traders, (Unit 2)')).toEqual(['sri', 'ganesh', 'traders', 'unit', '2']);
  });
  test('empty gives empty list', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize('---')).toEqual([]);
  });
  test('keeps non-Latin letters', () => {
    expect(tokenize('ಮೂಲ ಬಿಲ್')).toHaveLength(2);
  });
});

describe('normalizeCompanyName', () => {
  test('E5 M/s and Pvt Ltd are removed', () => {
    expect(normalizeCompanyName('M/s. Sri Ganesh Traders Pvt. Ltd.')).toBe('sri ganesh traders');
  });
  test('E5 Pvt Ltd equals Private Limited', () => {
    expect(normalizeCompanyName('Abc Pvt Ltd')).toBe(normalizeCompanyName('ABC Private Limited'));
  });
  test('E5 & equals and', () => {
    expect(normalizeCompanyName('Ram & Sons')).toBe(normalizeCompanyName('Ram and Sons'));
  });
  test('E5 Messrs and The are removed', () => {
    expect(normalizeCompanyName('Messrs The Hindustan Stores LLP')).toBe('hindustan stores');
  });
  test('m/s inside a word is not removed', () => {
    expect(normalizeCompanyName('Form/Sales Co')).toBe('form sales co');
  });
  test('removed legal words are listed separately', () => {
    const p = normalizeCompanyNameParts('M/s Abc Pvt Ltd');
    expect(p.name).toBe('abc');
    expect(p.removed).toEqual(['m/s', 'pvt', 'ltd']);
  });
  test('empty and only legal words', () => {
    expect(normalizeCompanyName('')).toBe('');
    expect(normalizeCompanyName('Pvt Ltd')).toBe('');
  });
});

describe('stripLabelPunctuation', () => {
  test('Invoice No. :- becomes invoice no', () => {
    expect(stripLabelPunctuation('Invoice No. :-')).toBe('invoice no');
  });
  test('Inv # becomes inv', () => {
    expect(stripLabelPunctuation('Inv #')).toBe('inv');
  });
  test('E-Way Bill No', () => {
    expect(stripLabelPunctuation('E-Way Bill No.:')).toBe('e way bill no');
  });
  test('only punctuation gives empty', () => {
    expect(stripLabelPunctuation(' : - ')).toBe('');
  });
});
