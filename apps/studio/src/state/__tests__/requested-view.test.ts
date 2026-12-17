import { describe, it, expect } from 'vitest';
import { requestedAfterNavigate, viewAfterOpen, DEFAULT_OPEN_VIEW } from '../requested-view.js';

/**
 * Les deux scénarios vérifiés à la main dans le navigateur, réduits à leur
 * règle : un clic sans site est retenu, et l'ouverture d'un site y mène.
 */
describe('écran demandé sans site ouvert', () => {
  it('retient l’écran cliqué pendant le chargement, et l’ouverture y mène', () => {
    const requested = requestedAfterNavigate(false, 'message-schedule');
    expect(requested).toBe('message-schedule');
    expect(viewAfterOpen(requested)).toBe('message-schedule');
  });

  it('après un échec, ouvrir un autre site depuis la liste mène à l’écran demandé', () => {
    // Le dernier clic l'emporte : on peut changer d'avis avant d'ouvrir.
    let requested = requestedAfterNavigate(false, 'foundation');
    requested = requestedAfterNavigate(false, 'message-schedule');
    expect(viewAfterOpen(requested)).toBe('message-schedule');
  });

  it('ne retient rien quand un site est déjà chargé', () => {
    expect(requestedAfterNavigate(true, 'message-schedule')).toBeNull();
  });

  it('ne retient jamais les membres, qui ne portent sur aucun site', () => {
    expect(requestedAfterNavigate(false, 'members')).toBeNull();
  });

  it('mène au socle quand rien n’a été demandé', () => {
    expect(DEFAULT_OPEN_VIEW).toBe('foundation');
    expect(viewAfterOpen(null)).toBe('foundation');
  });
});
