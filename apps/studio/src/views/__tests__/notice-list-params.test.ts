import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { notice } from '@azimut/core-model';
import { I18nProvider } from '../../i18n/index.js';
import { NoticeList } from '../message-schedule/NoticeList.js';

/** Un refus de saisie se lit avec ses valeurs, jamais avec ses marques `{…}`. */
describe('NoticeList — paramètres d’un refus', () => {
  it('remplace les marques par les valeurs du refus', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(NoticeList, {
      notices: [
        notice('shell.form.profile.key.taken', 'blocking', { key: 'accessible' }),
        notice('shell.form.cell.absorbed_referenced', 'blocking', { code: 'B12', count: 2 }),
      ],
    })));
    expect(html).toContain('Le code « accessible » est déjà celui d’un profil de ce site.');
    expect(html).toContain('L’empreinte B12 est citée par 2 autre(s)');
    expect(html).not.toMatch(/\{[a-z_]+\}/);
  });
});
