/**
 * Les figures.
 *
 * Ce qu'on vérifie ici n'est pas qu'une carte soit « belle » — un test ne sait
 * pas voir — mais les quatre propriétés sans lesquelles les figures ne servent
 * à rien : elles sont **jouables**, elles **occupent la piste**, elles se
 * **répètent**, et elles **diffèrent d'un morceau à l'autre**.
 */

import { describe, expect, it } from 'vitest';

import {
  FIGURES, FIGURES_PAR_MORCEAU, NOTES_MAX_PAR_FIGURE, graineDe, grammaireDe,
  poserFigures, rafalesDe, type NoteAPlacer,
} from './figures.js';
import { NB_VOIES } from './voies.js';

const PAS_PAR_MESURE = 16;
/** Une note toutes les `tousLes` subdivisions, à 0,125 s le pas. */
const suite = (combien: number, tousLes = 1): NoteAPlacer[] =>
  Array.from({ length: combien }, (_, i) => ({
    instant: i * tousLes * 0.125,
    pas: i * tousLes,
    voie: 0,
  }));

describe('le vocabulaire', () => {
  it('ne demande jamais deux frappes de suite au même doigt', () => {
    // L'invariant qui rend une figure jouable. Une figure qui répéterait une
    // colonne serait injouable en rafale, quelle que soit son allure.
    for (const figure of FIGURES) {
      for (let ancre = 0; ancre < NB_VOIES; ancre += 1) {
        for (let i = 0; i < 24; i += 1) {
          expect(figure.voie(i, ancre)).not.toBe(figure.voie(i + 1, ancre));
        }
      }
    }
  });

  it('reste dans les quatre colonnes', () => {
    for (const figure of FIGURES) {
      for (let ancre = 0; ancre < NB_VOIES; ancre += 1) {
        for (let i = 0; i < 24; i += 1) {
          const v = figure.voie(i, ancre);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThan(NB_VOIES);
        }
      }
    }
  });

  it('annonce sa largeur avec exactitude', () => {
    // La largeur décide du glissement : une figure qui se dirait large sans
    // l'être laisserait deux colonnes vides tout un morceau.
    for (const figure of FIGURES) {
      const vues = new Set(Array.from({ length: 24 }, (_, i) => figure.voie(i, 0)));
      expect(vues.size).toBe(figure.largeur);
    }
  });
});

describe('la grammaire d’un morceau', () => {
  it('retient trois figures distinctes', () => {
    for (const id of ['zen-devils', 'psychic', 'the-lab', 'ascend', 'import-0']) {
      const g = grammaireDe(graineDe(id));
      expect(g).toHaveLength(FIGURES_PAR_MORCEAU);
      expect(new Set(g.map((f) => f.nom)).size).toBe(FIGURES_PAR_MORCEAU);
    }
  });

  it('comprend toujours un escalier', () => {
    // La figure la plus lisible du genre : une carte sans aucun escalier
    // n'offre aucune prise à la première écoute.
    for (const id of ['zen-devils', 'psychic', 'the-lab', 'ascend', 'stomper']) {
      const g = grammaireDe(graineDe(id));
      expect(g.some((f) => f.nom.startsWith('escalier'))).toBe(true);
    }
  });

  it('donne des vocabulaires différents à des morceaux différents', () => {
    // C'est le « thème » : deux bandes ne doivent pas se jouer pareil.
    const noms = ['zen-devils', 'psychic', 'the-lab', 'ascend', 'stomper', 'jaycore']
      .map((id) => grammaireDe(graineDe(id)).map((f) => f.nom).sort().join('+'));
    expect(new Set(noms).size).toBeGreaterThan(1);
  });

  it('rend toujours la même chose pour le même morceau', () => {
    expect(grammaireDe(graineDe('zen-devils')).map((f) => f.nom))
      .toEqual(grammaireDe(graineDe('zen-devils')).map((f) => f.nom));
  });
});

describe('le découpage en rafales', () => {
  it('coupe sur les frontières de mesure', () => {
    // La mesure est l'unité que la musique répète : c'est là que la main doit
    // pouvoir se remettre en place.
    for (const rafale of rafalesDe(suite(64), PAS_PAR_MESURE)) {
      const mesures = new Set(rafale.map((n) => Math.floor(n.pas / PAS_PAR_MESURE)));
      expect(mesures.size).toBe(1);
    }
  });

  it('ne laisse aucune figure s’étendre sans fin', () => {
    /*
     * Le défaut du premier jet : ne coupant que sur les silences, un morceau
     * régulier — c'est-à-dire la plupart — formait **une seule rafale** de deux
     * cent quarante notes, et recevait donc un seul trille sur deux voies
     * pendant une minute.
     */
    for (const rafale of rafalesDe(suite(240), PAS_PAR_MESURE)) {
      expect(rafale.length).toBeLessThanOrEqual(NOTES_MAX_PAR_FIGURE);
    }
  });

  it('coupe sur les silences', () => {
    const avecTrou: NoteAPlacer[] = [
      { instant: 0, pas: 0, voie: 0 },
      { instant: 0.12, pas: 1, voie: 0 },
      { instant: 0.24, pas: 2, voie: 0 },
      // Une seconde plus tard : autre geste.
      { instant: 1.24, pas: 10, voie: 0 },
      { instant: 1.36, pas: 11, voie: 0 },
    ];
    expect(rafalesDe(avecTrou, 0)).toHaveLength(2);
  });
});

describe('la pose des figures', () => {
  it('occupe les quatre colonnes sur une carte dense', () => {
    /*
     * Le défaut que le glissement corrige.
     *
     * Une figure étroite — trille, alternance — n'occupe que deux colonnes. Sur
     * un morceau régulier, où toutes les mesures ont la même clé rythmique et
     * reçoivent donc la même figure, la carte n'utilisait **que deux colonnes du
     * début à la fin** : la moitié de la piste restait vide.
     */
    const posees = poserFigures(suite(240), graineDe('essai'), PAS_PAR_MESURE);
    expect(new Set(posees.map((n) => n.voie)).size).toBe(NB_VOIES);
  });

  it('ne demande jamais deux frappes de suite au même doigt', () => {
    const posees = poserFigures(suite(240), graineDe('essai'), PAS_PAR_MESURE);
    for (let i = 1; i < posees.length; i += 1) {
      const avant = posees[i - 1] as NoteAPlacer;
      const apres = posees[i] as NoteAPlacer;
      // Seulement à l'intérieur d'un geste : deux notes espacées peuvent
      // légitimement partager une colonne.
      if (apres.instant - avant.instant > 0.2) continue;
      expect(apres.voie).not.toBe(avant.voie);
    }
  });

  it('donne le même geste à deux passages qui sonnent pareil', () => {
    /*
     * C'est ce qui fait qu'une carte s'apprend : le refrain revient, et la main
     * sait déjà quoi faire. Rien n'est mémorisé — deux passages identiques
     * tombent sur la même figure parce qu'ils ont la même clé rythmique.
     *
     * On compare le **mouvement** et non les colonnes : une figure étroite
     * glisse d'un cran à chaque rafale pour ne pas laisser la moitié de la piste
     * vide, donc son dessin se déplace alors que le geste reste identique. C'est
     * la suite des déplacements que la main apprend, pas la position absolue.
     */
    const posees = poserFigures(suite(96), graineDe('essai'), PAS_PAR_MESURE);
    const mouvementsParTaille = new Map<number, Set<string>>();

    for (const rafale of rafalesDe(posees, PAS_PAR_MESURE)) {
      const mouvement = rafale.slice(1)
        .map((n, i) => (n.voie - (rafale[i] as NoteAPlacer).voie + NB_VOIES) % NB_VOIES)
        .join(',');
      const vus = mouvementsParTaille.get(rafale.length) ?? new Set<string>();
      vus.add(mouvement);
      mouvementsParTaille.set(rafale.length, vus);
    }

    // Toutes les rafales de même longueur ont ici la même figure rythmique —
    // une note par pas — donc le même geste.
    for (const vus of mouvementsParTaille.values()) expect(vus.size).toBe(1);
  });

  it('laisse les notes isolées là où la musique les met', () => {
    // Une note seule ne porte aucune figure, et sa voie continue de dire la
    // brillance du son. Sacrifier cela pour placer un motif sur deux notes
    // n'aurait aucun sens.
    const isolees: NoteAPlacer[] = [
      { instant: 0, pas: 0, voie: 3 },
      { instant: 1, pas: 8, voie: 1 },
      { instant: 2, pas: 16, voie: 2 },
    ];
    expect(poserFigures(isolees, graineDe('essai'), PAS_PAR_MESURE).map((n) => n.voie))
      .toEqual([3, 1, 2]);
  });

  it('ne perd ni n’invente aucune note', () => {
    const posees = poserFigures(suite(240), graineDe('essai'), PAS_PAR_MESURE);
    expect(posees).toHaveLength(240);
    expect(posees.map((n) => n.pas)).toEqual(suite(240).map((n) => n.pas));
  });
});
