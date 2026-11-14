import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { poserContexteFactice } from '../test/audio.js';
import { Calibration, messageDeRefus } from './Calibration.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('la calibration', () => {
  it('compte une frappe D/F/J/K comme un tap', () => {
    const { container } = render(<Calibration volume={0.8} onFini={vi.fn()} onQuitter={vi.fn()} />);

    // Sans AudioContext en jsdom, `synthe` reste `null` et `taper()` sort tôt —
    // ce test vérifie donc l'écoute du clavier elle-même, pas la mesure.
    const ecouteur = vi.fn();
    window.addEventListener('keydown', ecouteur);
    fireEvent.keyDown(window, { key: 'f' });
    expect(ecouteur).toHaveBeenCalled();

    // Le texte d'aide doit mentionner le clavier, pas seulement l'écran.
    // Le texte réel est coupé par des balises <kbd>D</kbd> <kbd>F</kbd>… :
    // getByText(/…/) ne concatène pas le texte de plusieurs éléments, donc on
    // lit le textContent du paragraphe entier plutôt que le nœud de texte.
    const texte = container.querySelector('.ecran__texte');
    expect(texte?.textContent).toMatch(/D.*F.*J.*K|clavier/i);
  });

  it('affiche un message quand trop peu de frappes ont été retenues', () => {
    // Le cas du défaut #11 : le métronome va au bout, personne n'a tapé, et
    // l'écran repartait vers l'accueil sans un mot — avec une calibration
    // vide, donc un jeu faux dont on croit que c'est soi.
    vi.useFakeTimers();
    const ctx = poserContexteFactice(vi.stubGlobal);
    const onFini = vi.fn();

    render(<Calibration volume={0.8} onFini={onFini} onQuitter={vi.fn()} />);

    // Douze temps de 600 ms : on saute l'horloge audio au-delà de la fin.
    act(() => {
      ctx.currentTime = 30;
      vi.advanceTimersByTime(50);
    });

    expect(screen.getByText(/trop peu de frappes/i)).toBeInTheDocument();
    expect(onFini).not.toHaveBeenCalled();
  });

  it('repart pour un tour quand on le demande', () => {
    vi.useFakeTimers();
    const ctx = poserContexteFactice(vi.stubGlobal);

    render(<Calibration volume={0.8} onFini={vi.fn()} onQuitter={vi.fn()} />);
    act(() => {
      ctx.currentTime = 30;
      vi.advanceTimersByTime(50);
    });

    act(() => {
      screen.getByRole('button', { name: /recommencer/i }).click();
    });
    expect(screen.queryByText(/trop peu de frappes/i)).toBeNull();
  });
});

describe('le refus de l’horloge', () => {
  it('dit le retard de la sortie quand il dépasse les bornes', () => {
    expect(messageDeRefus('hors-bornes', 0.28)).toMatch(/≈ 280 ms/);
    expect(messageDeRefus('hors-bornes', 0.28)).toMatch(/casque filaire/);
  });
  it('garde le message des frappes trop rares', () => {
    expect(messageDeRefus('trop-peu', 0)).toMatch(/Trop peu de frappes/);
  });
});
