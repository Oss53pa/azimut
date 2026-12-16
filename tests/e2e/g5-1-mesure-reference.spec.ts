import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractFontMetrics, fontMeasurer, measureText } from '@azimut/core-model/font-metrics';

/**
 * G5.1, point 5 — « Un test compare la mesure calculée à un rendu de
 * référence et détecte toute dérive. » T-0.16 : « la mesure calculée concorde
 * avec un rendu de référence ».
 *
 * Le rendu de référence est celui d'un moteur de mise en forme complet, le
 * navigateur de la chaîne d'essai, réglé comme la mesure : approche de paires
 * appliquée, ligatures et substitutions contextuelles coupées, géométrie
 * exacte (`geometricPrecision`). Sans ce dernier réglage, le poste de la CI
 * arrondit chaque chasse au pixel (« Toilettes » : 506 au lieu de 506,54),
 * selon les réglages de rendu du système, que la mesure n'a pas à suivre. La mesure, elle,
 * ne lit que la table. Le navigateur sert ici de témoin, jamais de mesure.
 *
 * Tolérance : un dixième de pixel sur un corps de 200 pixels, soit l'arrondi
 * de mise en page du moteur (1/64 de pixel) cumulé sur une ligne. Une chasse
 * ou une paire mal lue s'écarte de plusieurs pixels.
 */
const FONTS = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/design-tokens/src/fonts');
const SIZE_PX = 200;
const TOLERANCE_PX = 0.1;

const TEXTS = [
  'Toilettes', 'Sortie de secours', 'Accueil — Hall B', 'Pharmacie', 'Office',
  'AVATAR Wave', 'LT AT VA To Yo', 'Yvonne, Tâche, Œuvre, Ève', 'Niveau −1 · Parking',
  'Restrooms', 'Lifts & stairs', 'Escalier 12', 'Œ æ ç ÿ É È Ê Ë',
];

for (const name of ['ibm-plex-mono-latin-400', 'grand-hotel-latin']) {
  test(`G5.1 — la mesure depuis la table concorde avec le rendu de référence : ${name}`, async ({ page }) => {
    const bytes = readFileSync(resolve(FONTS, `${name}.woff2`));
    const measurer = fontMeasurer(
      extractFontMetrics(new Uint8Array(bytes), x => new Uint8Array(brotliDecompressSync(x))),
    );
    await page.setContent(
      `<style>@font-face{font-family:Reference;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2')}` +
      `span{font-family:Reference;font-size:${String(SIZE_PX)}px;white-space:pre;font-kerning:normal;` +
      'text-rendering:geometricPrecision;' +
      'font-variant-ligatures:none;font-feature-settings:"liga" 0,"clig" 0,"calt" 0}</style><div id="host"></div>',
    );
    for (const text of TEXTS) {
      const measured = measureText(measurer, text, SIZE_PX);
      expect(measured.missing, `${name} « ${text} » : caractères non couverts`).toEqual([]);
      const rendered = await page.evaluate(async ({ text, size }) => {
        await document.fonts.load(`${String(size)}px Reference`, text);
        const span = document.createElement('span');
        span.textContent = text;
        document.getElementById('host')?.appendChild(span);
        const width = span.getBoundingClientRect().width;
        span.remove();
        return width;
      }, { text, size: SIZE_PX });
      expect(Math.abs(rendered - measured.width), `${name} « ${text} » : rendu ${String(rendered)}, mesure ${String(measured.width)}`)
        .toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });
}
