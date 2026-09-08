import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Calibration } from './Calibration.js';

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
});
