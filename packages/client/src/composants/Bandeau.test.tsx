import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { COMPTE_NEUF, compter, VERDICT } from '@rythmotom/engine';

import { Bandeau } from './Bandeau.js';

describe('le bandeau de jeu', () => {
  it('affiche les points du compte, formatés en français', () => {
    let compte = COMPTE_NEUF;
    for (let i = 0; i < 3; i += 1) compte = compter(compte, VERDICT.PARFAIT);
    render(
      <Bandeau
        titre="Veilleuse" sousTitre="la mineur · 96" compte={compte}
        vitesse={1} onQuitter={vi.fn()} onChangerVitesse={vi.fn()}
      />,
    );
    expect(screen.getByText(compte.points.toLocaleString('fr-FR'))).toBeInTheDocument();
  });

  it('ne montre pas la série avant cinq notes', () => {
    let compte = COMPTE_NEUF;
    for (let i = 0; i < 3; i += 1) compte = compter(compte, VERDICT.PARFAIT);
    render(
      <Bandeau
        titre="Veilleuse" sousTitre="" compte={compte}
        vitesse={1} onQuitter={vi.fn()} onChangerVitesse={vi.fn()}
      />,
    );
    expect(screen.queryByText(/×3/)).not.toBeInTheDocument();
  });

  it('porte le bouton de son commun', () => {
    render(
      <Bandeau
        titre="Veilleuse" sousTitre="" compte={COMPTE_NEUF} vitesse={1}
        onQuitter={vi.fn()} onChangerVitesse={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: /son|volume/i })).toBeInTheDocument();
  });

  it('appelle onQuitter au clic sur Quitter', () => {
    const onQuitter = vi.fn();
    const { getByRole } = render(
      <Bandeau
        titre="Veilleuse" sousTitre="" compte={COMPTE_NEUF}
        vitesse={1} onQuitter={onQuitter} onChangerVitesse={vi.fn()}
      />,
    );
    getByRole('button', { name: /quitter/i }).click();
    expect(onQuitter).toHaveBeenCalled();
  });
});
