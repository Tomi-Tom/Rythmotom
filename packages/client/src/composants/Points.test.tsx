import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { COMPTE_NEUF, VERDICT, compter } from '@rythmotom/engine';

import { Points } from './Points.js';

describe('le score', () => {
  it('vit dans une région annoncée', () => {
    render(<Points compte={COMPTE_NEUF} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('est mis en forme en français', () => {
    let compte = COMPTE_NEUF;
    for (let i = 0; i < 40; i += 1) compte = compter(compte, VERDICT.PARFAIT);
    expect(compte.points).toBeGreaterThan(999);
    render(<Points compte={compte} />);
    // `getByText` normalise les espaces : le séparateur de milliers français
    // est une espace insécable étroite, et la comparaison échouerait dessus.
    expect(screen.getByRole('status').textContent)
      .toBe(compte.points.toLocaleString('fr-FR'));
  });
});
