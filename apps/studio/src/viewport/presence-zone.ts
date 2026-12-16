/**
 * S6.7c — la zone de travail d'un poste : le rectangle que sa vue montre, en
 * mètres du repère du niveau (décision Q13). Pur.
 *
 * Arrondie au centimètre : un glissement imperceptible ne fait pas repartir
 * une annonce, et la valeur publiée reste stable d'un rendu à l'autre.
 */
import type { WorkZone } from '../state/presence.js';
import { visibleBounds } from './view-transform.js';
import type { ViewState, Viewport } from './view-transform.js';

const round = (value: number): number => Math.round(value * 100) / 100;

export function zoneOfView(view: ViewState, viewport: Viewport): WorkZone | null {
  const scale = view.scale_px_per_m;
  if (!Number.isFinite(scale) || scale <= 0) return null;
  const { min, max } = visibleBounds(view, viewport);
  const zone = {
    x: round(min.x_m),
    y: round(min.y_m),
    w: round(max.x_m - min.x_m),
    h: round(max.y_m - min.y_m),
  };
  // La base refuse une zone hors bornes (0087) : mieux vaut n'en rien dire.
  const inside = Math.abs(zone.x) <= 1_000_000 && Math.abs(zone.y) <= 1_000_000
    && zone.w > 0 && zone.w <= 1_000_000 && zone.h > 0 && zone.h <= 1_000_000;
  return inside ? zone : null;
}
