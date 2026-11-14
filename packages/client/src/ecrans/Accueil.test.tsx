import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DIFFICULTE, REPERTOIRE } from '@rythmotom/engine';

import { Accueil } from './Accueil.js';
import { REGLAGES_DEFAUT } from '../lib/reglages.js';

describe('les pastilles de difficulté', () => {
  it('signale « Seul au clavier » et « Partager » quand elles donnent la même carte', () => {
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
    expect(exp).toHaveTextContent('= Partager');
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
    expect(exp).not.toHaveTextContent('= Partager');
  });
});

describe('les cloches', () => {
  it('présente les quatre morceaux du générateur comme quatre cloches', () => {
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
    const cloches = screen.getAllByRole('radio');
    expect(cloches).toHaveLength(REPERTOIRE.length);
    expect(cloches[1]).toHaveAttribute('aria-checked', 'true');
  });

  it('sonne au clic sur la corde', () => {
    const onJouer = vi.fn();
    render(
      <Accueil
        reglages={REGLAGES_DEFAUT}
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte={DIFFICULTE.FACILE}
        onEpreuve={vi.fn()} onDifficulte={vi.fn()} onJouer={onJouer}
        onCalibrer={vi.fn()} onReglage={vi.fn()}
        volume={0.8} onVolume={vi.fn()}
        importes={[]} onImporte={vi.fn()} onRetire={vi.fn()}
        onEditer={null} locales={[]}
      />,
    );
    screen.getByRole('button', { name: /sonner/i }).click();
    expect(onJouer).toHaveBeenCalled();
  });
});
