import { describe, it, expect } from 'vitest';
import {
  MESSAGES_FR,
  MESSAGES_EN,
  makeTranslate,
  interpolate,
  type UiMessageKey,
} from '../index.js';
import { MODULE_FAMILIES } from '../../product-map.js';

describe('D12.1 — UI message catalogue', () => {
  const keys = Object.keys(MESSAGES_FR) as UiMessageKey[];

  it('has at least one key', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  it('FR and EN cover exactly the same keys', () => {
    expect(Object.keys(MESSAGES_EN).sort()).toEqual([...keys].sort());
  });

  it('no message is empty in either language', () => {
    for (const key of keys) {
      expect(MESSAGES_FR[key].length).toBeGreaterThan(0);
      expect(MESSAGES_EN[key].length).toBeGreaterThan(0);
    }
  });

  it('keys follow the domain.screen.element convention (lowercase dotted)', () => {
    // At least three lowercase segments; underscores and digits allowed inside
    // a segment so keys can mirror action/tool identifiers (e.g. select_all).
    const pattern = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+){2,}$/;
    for (const key of keys) {
      expect(pattern.test(key), key).toBe(true);
    }
  });

  it('the domain segment is a module family or the shared shell', () => {
    // T-0.15: domain = product-map family; `shell` holds the chrome common to all.
    const domains = new Set<string>([...MODULE_FAMILIES, 'shell']);
    for (const key of keys) {
      expect(domains.has(key.split('.')[0] ?? ''), key).toBe(true);
    }
  });
});

describe('D12.1 — translator', () => {
  it('translates by language', () => {
    expect(makeTranslate('fr')('shell.nav.item.checks')).toBe('Contrôles');
    expect(makeTranslate('en')('shell.nav.item.checks')).toBe('Checks');
  });

  it('falls back to French for an unknown language', () => {
    expect(makeTranslate('de')('shell.nav.item.checks')).toBe('Contrôles');
  });

  it('interpolates named placeholders', () => {
    expect(interpolate('a {x} b {y}', { x: 1, y: 'z' })).toBe('a 1 b z');
  });

  it('leaves unmatched placeholders untouched', () => {
    expect(interpolate('a {x}', {})).toBe('a {x}');
  });

  it('interpolates through the translator', () => {
    const t = makeTranslate('en');
    expect(t('conception.validation.skipped.message', { list: 'A, B' })).toBe('Checks skipped: A, B');
  });
});
