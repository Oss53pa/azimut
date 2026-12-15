import { describe, it, expect } from 'vitest';
import { allReferenceSites } from '@azimut/testkit';
import { deriveDecisionPoints } from '../decision-points.js';

/**
 * T-1.11 — « sur chaque site de référence, la liste attendue est produite
 * exactement. Un nœud à une seule issue n'est jamais un point de décision. »
 *
 * Règle tranchée par Oss53pa le 15 décembre 2026 : le demi-tour n'est pas un
 * choix. Un nœud est un point de décision si, arrivé par l'une de ses arêtes,
 * il reste au moins deux issues autres que le retour ; une entrée, d'où l'on
 * part sans être arrivé, l'est si elle offre au moins deux issues.
 *
 * Les listes ci-dessous ont été relues contre le graphe de chaque site, profil
 * standard : chaque nœud d'au moins trois arêtes praticables y figure, hors
 * les nœuds de destination ; aucun nœud de passage (palier d'escalier ou
 * d'ascenseur, parvis, passerelle, deux arêtes) n'y figure, sauf une entrée.
 * Elles ne sont pas recopiées d'une exécution : une liste qui change dit que la
 * règle, ou le site, a changé.
 */
const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  'ref-minimal': ['n-junction'],
  'ref-broken': ['n-brk-entrance'],
  'ref-adversarial': ['n-adv-a', 'n-adv-b'],
  'ref-multilevel': ['n-ml-hall', 'n-ml-hall-r1'],
  'ref-retail': [
    'n-rt-a-hall-r1', 'n-rt-a-lobby', 'n-rt-g-asc-r1', 'n-rt-g-esc-r1', 'n-rt-g-hall-r1', 'n-rt-g-hall-r2', 'n-rt-g-lobby',
  ],
  'ref-health': [
    'n-hl-asc-brancard-rdc', 'n-hl-asc-public-rdc', 'n-hl-c-hall', 'n-hl-couloir', 'n-hl-esc-r1', 'n-hl-esc-rdc',
    'n-hl-hall', 'n-hl-palier-r1', 'n-hl-sas-urgences',
  ],
  'ref-transit': ['n-tr-asc-hall', 'n-tr-hall', 'n-tr-mezz', 'n-tr-passage'],
  'ref-campus': ['n-cp-a-hall', 'n-cp-a-parvis', 'n-cp-b-hall', 'n-cp-b-palier', 'n-cp-c-hall'],
};

describe('T-1.11 — la liste des points de décision, exacte, sur chaque site de référence', () => {
  it('chaque site de référence a sa liste attendue', () => {
    expect([...allReferenceSites.keys()].sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const [key, site] of allReferenceSites) {
    it(`${key} : la liste produite est exactement la liste attendue`, () => {
      const profile = site.travel_profiles.find(p => p.key === 'standard');
      if (profile === undefined) throw new Error(`${key} : profil standard absent`);
      const points = deriveDecisionPoints(site, profile, site.destinations);
      if (!points.ok) throw new Error(points.findings.map(f => f.code).join(','));
      expect(points.value.map(p => p.node_id)).toEqual(EXPECTED[key]);
    });
  }

  it('aucun point de décision n’offre moins de deux issues', () => {
    for (const [, site] of allReferenceSites) {
      const profile = site.travel_profiles.find(p => p.key === 'standard');
      if (profile === undefined) continue;
      const points = deriveDecisionPoints(site, profile, site.destinations);
      if (points.ok) for (const p of points.value) expect(p.branch_count).toBeGreaterThanOrEqual(2);
    }
  });
});
