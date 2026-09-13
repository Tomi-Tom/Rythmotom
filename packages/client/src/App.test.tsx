/**
 * L'enchaînement des écrans, vu du dehors.
 *
 * Le seul point vérifié ici est celui que le cadre commun impose : la sortie
 * du jeu rouvre le rack **sur la cartouche du jeu**, pas sur sa première. Un
 * retour qui perd le numéro transforme onze jeux en onze culs-de-sac.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './App.js';

describe('le lien retour', () => {
  it('pointe vers la cartouche TBP-010 sur l’accueil', () => {
    render(<App />);
    const lien = screen.getByRole('link', { name: /arcade/i });
    expect(lien).toHaveAttribute('href', expect.stringContaining('TBP-010'));
  });
});

describe('la transition du meuble vers l’écran', () => {
  it('porte la classe de transition juste après LANCER', () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /lancer/i }));
    expect(container.querySelector('.app--transition')).not.toBeNull();
  });
});
