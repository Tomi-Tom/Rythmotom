/**
 * Le résultat, vu du dehors.
 *
 * Ce qui est vérifié ici n'est pas la mise en page — elle appartient au cadre
 * commun — mais le contrat que le cadre impose : les trois actions dans le
 * même ordre, et le détail de la partie rendu dans le contenu libre plutôt
 * que perdu.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { COMPTE_NEUF, REPERTOIRE, VERDICT, compter } from '@rythmotom/engine';

import { ENREGISTREMENTS } from '../pistes/index.js';
import { Resultat } from './Resultat.js';

const compte = compter(COMPTE_NEUF, VERDICT.PARFAIT);

describe('le résultat', () => {
  it('utilise le cadre commun EcranFin', () => {
    render(
      <Resultat
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte="facile" compte={compte}
        precision={1} rang="S" record={false}
        ratees={[]} duree={30}
        onRejouer={vi.fn()} onAccueil={vi.fn()}
      />,
    );
    // EcranFin impose REJOUER · L'ARCADE · PARTAGER.
    expect(screen.getByRole('button', { name: /rejouer/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /arcade/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /partager/i })).toBeInTheDocument();
  });

  it('garde une sortie vers le choix du morceau, après les trois', () => {
    const onAccueil = vi.fn();
    render(
      <Resultat
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte="facile" compte={compte}
        precision={1} rang="S" record={false}
        ratees={[]} duree={30}
        onRejouer={vi.fn()} onAccueil={onAccueil}
      />,
    );
    screen.getByRole('button', { name: /autre morceau/i }).click();
    expect(onAccueil).toHaveBeenCalled();
  });

  it('montre la frise des ratés dans le contenu libre', () => {
    render(
      <Resultat
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte="facile" compte={compte}
        precision={1} rang="S" record={false}
        ratees={[4, 12]} duree={30}
        onRejouer={vi.fn()} onAccueil={vi.fn()}
      />,
    );
    expect(screen.getByRole('img', { name: /2 notes? ratées? sur/i })).toBeInTheDocument();
  });
});

describe('le tout parfait', () => {
  it('sature le tube, et lui seul', () => {
    const parfaite = compter(COMPTE_NEUF, VERDICT.PARFAIT);
    const { container, rerender } = render(
      <Resultat
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte="facile" compte={parfaite}
        precision={1} rang="S" record={false}
        ratees={[]} duree={30}
        onRejouer={vi.fn()} onAccueil={vi.fn()}
      />,
    );
    expect(container.querySelector('.resultat--parfait')).not.toBeNull();

    const manquee = compter(parfaite, VERDICT.MANQUEE);
    rerender(
      <Resultat
        epreuve={{ sorte: 'synthese', morceau: REPERTOIRE[0]! }}
        difficulte="facile" compte={manquee}
        precision={0.5} rang="B" record={false}
        ratees={[2]} duree={30}
        onRejouer={vi.fn()} onAccueil={vi.fn()}
      />,
    );
    expect(container.querySelector('.resultat--parfait')).toBeNull();
  });

  it('crédite la bande jouée : auteur, source, licence, extrait', () => {
    const piste = ENREGISTREMENTS.find((p) => p.id === 'space-jazz')!;
    render(
      <Resultat
        epreuve={{ sorte: 'enregistrement', piste }}
        difficulte="facile" compte={compte}
        precision={1} rang="S" record={false}
        ratees={[]} duree={100}
        onRejouer={vi.fn()} onAccueil={vi.fn()}
      />,
    );
    expect(screen.getByRole('link', { name: 'Kevin MacLeod' })).toHaveAttribute('href', expect.stringContaining('incompetech.com'));
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument();
    expect(screen.getByText(/extrait de 100 s, réencodé/)).toBeInTheDocument();
  });
});
