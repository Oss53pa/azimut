import { describe, it, expect } from 'vitest';
import {
  composePage, isFormatCompatible, layoutElementsProblem, PAGE_FORMATS, LAYOUT_TARGETS,
} from '../layout-composition.js';
import { compassRoseAngleDeg, type LegendEntry } from '../plan-legend.js';

const VALID = {
  title_block: { x_mm: 10, y_mm: 10, anchor: 'top_left' },
  legend: { x_mm: 280, y_mm: 190, anchor: 'bottom_right' },
  compass: { x_mm: 280, y_mm: 10, anchor: 'top_right' },
  margins_mm: { top: 10, right: 10, bottom: 10, left: 10 },
};

const PAGE = { width_mm: 297, height_mm: 210 };

const LEGEND: readonly LegendEntry[] = [
  { category_id: 'c1', code: 'MODE', sector_key: 'retail', count: 2 },
];

describe('T-2.19 — forme de elements, miroir de 0102', () => {
  it('accepte la forme fermée', () => {
    expect(layoutElementsProblem(VALID)).toBeNull();
  });

  it('refuse un champ inconnu à la racine : aucun contenu composé', () => {
    expect(layoutElementsProblem({ ...VALID, legend_entries: [] })).toBe('champ inconnu dans elements');
  });

  it('refuse un champ inconnu dans une position', () => {
    expect(layoutElementsProblem({ ...VALID, compass: { ...VALID.compass, angle_deg: 12 } }))
      .toBe('compass : position non conforme');
  });

  it('refuse un élément absent', () => {
    const rest = { title_block: VALID.title_block, compass: VALID.compass, margins_mm: VALID.margins_mm };
    expect(layoutElementsProblem(rest)).toBe('legend : position non conforme');
  });

  it.each([-1, 2001, Number.NaN, '10'])('refuse la coordonnée %s', x => {
    expect(layoutElementsProblem({ ...VALID, title_block: { ...VALID.title_block, x_mm: x } }))
      .toBe('title_block : position non conforme');
  });

  it('refuse un ancrage hors liste', () => {
    expect(layoutElementsProblem({ ...VALID, legend: { ...VALID.legend, anchor: 'middle' } }))
      .toBe('legend : position non conforme');
  });

  it('refuse une marge hors bornes ou un côté inconnu', () => {
    expect(layoutElementsProblem({ ...VALID, margins_mm: { ...VALID.margins_mm, top: 501 } }))
      .toBe('margins_mm.top non conforme');
    expect(layoutElementsProblem({ ...VALID, margins_mm: { ...VALID.margins_mm, gutter: 1 } }))
      .toBe('margins_mm non conforme');
  });

  it('refuse ce qui n’est pas un objet', () => {
    expect(layoutElementsProblem([])).toBe("elements n'est pas un objet");
    expect(layoutElementsProblem(null)).toBe("elements n'est pas un objet");
  });
});

describe('T-2.19 — format et cible', () => {
  it('l’impression refuse l’écran de borne, la borne n’accepte que lui, le web prend tout', () => {
    for (const format of PAGE_FORMATS) {
      expect(isFormatCompatible('print', format)).toBe(format !== 'kiosk_screen');
      expect(isFormatCompatible('kiosk', format)).toBe(format === 'kiosk_screen');
      expect(isFormatCompatible('web', format)).toBe(true);
    }
    expect(LAYOUT_TARGETS).toEqual(['print', 'kiosk', 'web']);
  });
});

describe('T-2.19 — composePage : la position composée, le contenu dérivé (E9.4)', () => {
  it('pose la légende reçue et la rose orientée depuis la rotation du plan', () => {
    const page = composePage({ page: PAGE, elements: VALID, legend: LEGEND, mapRotationDeg: -90 });
    expect(page.legend.entries).toBe(LEGEND);
    expect(page.compass.angle_deg).toBe(compassRoseAngleDeg(-90));
    expect(page.compass).toMatchObject({ x_mm: 280, y_mm: 10, anchor: 'top_right' });
    expect(page.content_box).toEqual({ x_mm: 10, y_mm: 10, width_mm: 277, height_mm: 190 });
  });

  it('une légende vide reste vide : rien n’est inventé', () => {
    expect(composePage({ page: PAGE, elements: VALID, legend: [], mapRotationDeg: 0 }).legend.entries)
      .toEqual([]);
  });

  it('refuse une forme non conforme', () => {
    expect(() => composePage({ page: PAGE, elements: { ...VALID, x: 1 }, legend: [], mapRotationDeg: 0 }))
      .toThrow('champ inconnu dans elements');
  });

  it('refuse un élément posé hors de la page', () => {
    expect(() => composePage({
      page: PAGE, elements: { ...VALID, compass: { ...VALID.compass, y_mm: 211 } }, legend: [], mapRotationDeg: 0,
    })).toThrow('compass hors de la page');
  });

  it('refuse des marges qui ne laissent aucune place au plan', () => {
    expect(() => composePage({
      page: PAGE, elements: { ...VALID, margins_mm: { top: 105, right: 0, bottom: 105, left: 0 } },
      legend: [], mapRotationDeg: 0,
    })).toThrow('aucune place');
  });

  it('refuse des dimensions de page non positives', () => {
    expect(() => composePage({ page: { width_mm: 0, height_mm: 210 }, elements: VALID, legend: [], mapRotationDeg: 0 }))
      .toThrow('non positives');
  });

  it('est déterministe : deux compositions identiques', () => {
    const a = composePage({ page: PAGE, elements: VALID, legend: LEGEND, mapRotationDeg: 33 });
    const b = composePage({ page: PAGE, elements: structuredClone(VALID), legend: LEGEND, mapRotationDeg: 33 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
