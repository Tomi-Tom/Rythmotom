import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DIFFICULTE, REPERTOIRE } from '@rythmotom/engine';

import { Accueil } from './Accueil.js';
import { REGLAGES_DEFAUT } from '../lib/reglages.js';

describe('les pastilles de difficulté', () => {
  it('signale ADV et EXP quand elles donnent la même carte', () => {
    // Veilleuse est REPERTOIRE[0] : c'est justement le morceau où ADV == EXP.
    render(
      <Accueil
        reglages={REGLAGES_DEFAUT}
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte={DIFFICULTE.FACILE}
        onEpreuve={vi.fn()} onDifficulte={vi.fn()} onJouer={vi.fn()}
        onCalibrer={vi.fn()} onReglage={vi.fn()}
        volume={0.8} onVolume={vi.fn()}
        importes={[]} onImporte={vi.fn()} onRetire={vi.fn()}
        onEditer={null} locales={[]}
      />,
    );
    const exp = screen.getByRole('button', { name: /^difficile,/i });
    expect(exp).toHaveTextContent('= ADV');
  });

  it('ne signale rien quand EXP ajoute des notes', () => {
    // Klaxon est REPERTOIRE[1] : 168 notes en ADV, 184 en EXP.
    render(
      <Accueil
        reglages={REGLAGES_DEFAUT}
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[1]! }}
        difficulte={DIFFICULTE.FACILE}
        onEpreuve={vi.fn()} onDifficulte={vi.fn()} onJouer={vi.fn()}
        onCalibrer={vi.fn()} onReglage={vi.fn()}
        volume={0.8} onVolume={vi.fn()}
        importes={[]} onImporte={vi.fn()} onRetire={vi.fn()}
        onEditer={null} locales={[]}
      />,
    );
    const exp = screen.getByRole('button', { name: /^difficile,/i });
    expect(exp).not.toHaveTextContent('= ADV');
  });
});

describe('la mise en page', () => {
  it('regroupe la scène et les rayons dans deux conteneurs distincts', () => {
    const { container } = render(
      <Accueil
        reglages={REGLAGES_DEFAUT}
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte={DIFFICULTE.FACILE}
        onEpreuve={vi.fn()} onDifficulte={vi.fn()} onJouer={vi.fn()}
        onCalibrer={vi.fn()} onReglage={vi.fn()}
        volume={0.8} onVolume={vi.fn()}
        importes={[]} onImporte={vi.fn()} onRetire={vi.fn()}
        onEditer={null} locales={[]}
      />,
    );
    expect(container.querySelector('.menu__gauche')).not.toBeNull();
    expect(container.querySelector('.menu__droite')).not.toBeNull();
  });
});
