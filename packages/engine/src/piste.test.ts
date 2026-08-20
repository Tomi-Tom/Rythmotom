/**
 * La taille de la carte jouable.
 *
 * Ce module ne calcule rien de vérifiable à l'oreille depuis un test : il prend
 * des **décisions de jeu**. Ce sont donc ces décisions qu'on vérifie, et chacune
 * de celles qui suivent est là parce qu'elle a été prise à l'envers une fois.
 */

import { describe, expect, it } from 'vitest';

import { dureeSubdivision, type NoteCarte } from './grille.js';
import {
  DENSITE_MOYENNE, ECART_MIN_TENUES, ECART_MIN_VOIE, PART_DOUBLES, repartirPiste, type Piste,
} from './piste.js';
import { DIFFICULTE, NB_VOIES, type Difficulte } from './voies.js';

const BPM = 120;
const SUBDIVISION = 4;
const PAS = dureeSubdivision(BPM, SUBDIVISION);

/** Une note de carte à un pas donné. */
const note = (pas: number, force: number, voie = 0): NoteCarte => ({
  instant: pas * PAS,
  pas,
  voie,
  fin: pas * PAS,
  tenue: false,
  force,
});

function piste(notes: readonly NoteCarte[], duree: number): Piste {
  return {
    id: 'essai',
    titre: 'Essai',
    sousTitre: '',
    fichier: '/essai.m4a',
    tempoBpm: BPM,
    subdivision: SUBDIVISION,
    offset: 0,
    duree,
    couleur: '#ffffff',
    licence: { nom: 'CC0', url: '', auteur: '', source: '' },
    notes,
  };
}

/** Un morceau régulier : une note tous les `tousLes` pas, force constante. */
function regulier(pas: number, tousLes: number, force = 1, depart = 0): NoteCarte[] {
  const notes: NoteCarte[] = [];
  // La voie tourne sur le **rang** de la note et non sur son pas : avec `p %
  // NB_VOIES` et un intervalle pair, seules les voies paires étaient servies, et
  // les tests mesuraient une carte à deux colonnes en croyant en voir quatre.
  for (let p = depart, i = 0; p < pas; p += tousLes, i += 1) {
    notes.push(note(p, force, i % NB_VOIES));
  }
  return notes;
}

/** Le nombre de notes par seconde entre deux instants. */
const densite = (notes: readonly { instant: number }[], de: number, a: number): number =>
  notes.filter((n) => n.instant >= de && n.instant < a).length / (a - de);

describe('le mode facile', () => {
  it('rend une carte même si pas une attaque ne tombe sur le temps', () => {
    /*
     * Le bug qu'on ne veut plus jamais revoir.
     *
     * L'ancienne version filtrait sur `pas % subdivision === 0` et rien d'autre.
     * Sur quatre des douze morceaux du catalogue, la grosse caisse ne tombait
     * pas sur cette case : *Glory Days* rendait **zéro note** en facile, et le
     * joueur qui choisissait la difficulté la plus accessible obtenait un
     * morceau muet pendant une minute et demie.
     */
    const decale = regulier(64 * SUBDIVISION, 4, 1, 1); // jamais sur le temps
    const carte = repartirPiste(piste(decale, 32), DIFFICULTE.FACILE);
    expect(carte.length).toBeGreaterThan(0);
  });

  it('reste plus clairsemé que normal, et normal que difficile', () => {
    const p = piste(regulier(64 * SUBDIVISION, 1), 32);
    const f = repartirPiste(p, DIFFICULTE.FACILE).length;
    const n = repartirPiste(p, DIFFICULTE.NORMAL).length;
    const d = repartirPiste(p, DIFFICULTE.DIFFICILE).length;
    expect(f).toBeLessThan(n);
    expect(n).toBeLessThan(d);
  });

  it('préfère les temps quand il y en a', () => {
    // Sur un morceau qui offre les deux, le facile doit prendre la charpente.
    const melange = [...regulier(64 * SUBDIVISION, 4, 1), ...regulier(64 * SUBDIVISION, 4, 1, 1)];
    const carte = repartirPiste(piste(melange, 32), DIFFICULTE.FACILE);
    const surTemps = carte.filter((n) => n.note.pas % SUBDIVISION === 0).length;
    expect(surTemps / carte.length).toBeGreaterThan(0.8);
  });
});

describe('la densité', () => {
  it('monte sur le drop au lieu de s’aplatir', () => {
    /*
     * Le point de tout le fichier.
     *
     * L'ancien plafond était constant, donc la carte d'un morceau était plate
     * quoi que fasse la musique : le drop de *Zen Devils*, mesuré à 7,8 attaques
     * par seconde, sortait à 5,0 comme le reste. Un jeu de rythme qui lisse la
     * dynamique du morceau qu'il fait jouer se trompe de métier.
     */
    const calme = regulier(30 * 8, 4, 0.15);          // 0 → 30 s, 2 notes/s, faibles
    const drop = regulier(45 * 8, 1, 1, 30 * 8);      // 30 → 45 s, 8 notes/s, fortes
    const carte = repartirPiste(piste([...calme, ...drop], 45), DIFFICULTE.DIFFICILE);

    const dansLeDrop = densite(carte, 33, 43);
    const dansLeCalme = densite(carte, 4, 26);
    expect(dansLeDrop).toBeGreaterThan(dansLeCalme * 2.5);
    expect(dansLeDrop).toBeGreaterThan(DENSITE_MOYENNE[DIFFICULTE.DIFFICILE]);
  });

  it('reste tenable en moyenne sur un morceau uniformément dense', () => {
    // Un morceau qui frappe sans discontinuer ne doit pas rendre une carte
    // impossible : la crête n'a de sens que par rapport à un creux.
    const carte = repartirPiste(piste(regulier(60 * 8, 1), 60), DIFFICULTE.DIFFICILE);
    // Les doubles ne comptent pas comme des gestes de plus : on mesure les
    // instants distincts.
    const instants = new Set(carte.map((n) => Math.round(n.instant * 1000)));
    expect(instants.size / 60).toBeLessThan(DENSITE_MOYENNE[DIFFICULTE.DIFFICILE] * 1.9);
  });
});

describe('l’étalement sur les voies', () => {
  it('ne laisse jamais deux notes d’une même voie sous l’écart d’un doigt', () => {
    // Tout le morceau est annoncé sur la voie 0 : sans étalement, la carte
    // demanderait à un seul doigt de frapper huit fois par seconde.
    const tout = regulier(30 * 8, 1).map((n) => ({ ...n, voie: 0 }));
    const carte = repartirPiste(piste(tout, 30), DIFFICULTE.DIFFICILE);

    const dernier = new Array<number>(NB_VOIES).fill(-Infinity);
    for (const n of carte) {
      expect(n.instant - (dernier[n.voie] as number)).toBeGreaterThanOrEqual(
        ECART_MIN_VOIE - 1e-9,
      );
      dernier[n.voie] = n.instant;
    }
  });
});

describe('les doubles notes', () => {
  const drop = () => {
    const calme = regulier(20 * 8, 4, 0.15);
    const fort = regulier(50 * 8, 2, 1, 20 * 8);
    return piste([...calme, ...fort], 50);
  };

  /** Les instants frappés sur deux voies à la fois. */
  const doubles = (carte: readonly { instant: number }[]): number[] => {
    const compte = new Map<number, number>();
    for (const n of carte) {
      const cle = Math.round(n.instant * 1000);
      compte.set(cle, (compte.get(cle) ?? 0) + 1);
    }
    return [...compte.entries()].filter(([, c]) => c >= 2).map(([t]) => t);
  };

  it('n’existent pas en facile', () => {
    expect(PART_DOUBLES[DIFFICULTE.FACILE]).toBe(0);
    expect(doubles(repartirPiste(drop(), DIFFICULTE.FACILE))).toHaveLength(0);
  });

  it('existent en difficile', () => {
    expect(doubles(repartirPiste(drop(), DIFFICULTE.DIFFICILE)).length).toBeGreaterThan(0);
  });

  it('tombent sur le drop, pas sur l’intro', () => {
    // Une double note est un accent. Placée dans un passage calme, elle ne
    // souligne rien et se contente de surprendre.
    const t = doubles(repartirPiste(drop(), DIFFICULTE.DIFFICILE));
    expect(t.every((ms) => ms / 1000 > 18)).toBe(true);
  });

  it('occupent deux voies distinctes, jamais deux fois la même', () => {
    const carte = repartirPiste(drop(), DIFFICULTE.DIFFICILE);
    for (const ms of doubles(carte)) {
      const ensemble = carte.filter((n) => Math.round(n.instant * 1000) === ms);
      expect(new Set(ensemble.map((n) => n.voie)).size).toBe(ensemble.length);
    }
  });

  it('ne dépassent pas leur quota', () => {
    const carte = repartirPiste(drop(), DIFFICULTE.DIFFICILE);
    const part = doubles(carte).length / carte.length;
    expect(part).toBeLessThanOrEqual(PART_DOUBLES[DIFFICULTE.DIFFICILE] + 0.01);
  });
});

describe('les tenues', () => {
  it('ne prennent pas le morceau en otage', () => {
    /*
     * Sur *Jaycore*, l'ancienne règle — trois pas de vide, sans plancher en
     * secondes — faisait de **65 % des notes** des tenues. À 200 battements,
     * trois double-croches durent 225 millisecondes : c'est une frappe, pas une
     * tenue, et le morceau se jouait le doigt posé.
     */
    const carte = repartirPiste(piste(regulier(60 * 8, 2), 60), DIFFICULTE.DIFFICILE);
    const part = carte.filter((n) => n.tenue).length / carte.length;
    expect(part).toBeLessThan(0.3);
  });

  it('apparaissent encore sur une carte dense', () => {
    /*
     * L'inverse du défaut précédent, et il est arrivé le même jour.
     *
     * En passant la règle au vide **global**, on avait fait disparaître les
     * tenues dès que la carte dépassait cinq notes par seconde : il n'y a plus
     * un seul trou dans une carte de j-core. Le vide qui compte est celui de la
     * voie — les trois autres doigts restent libres.
     */
    const carte = repartirPiste(piste(regulier(60 * 8, 2), 60), DIFFICULTE.DIFFICILE);
    expect(carte.filter((n) => n.tenue).length).toBeGreaterThan(5);
  });

  it('restent rares sur une carte saturée', () => {
    /*
     * Huit notes par seconde : les rares tenues qui subsistent tombent aux
     * coupures de figures, là où une colonne se libère le temps que la suivante
     * commence ailleurs. C'est une respiration, pas un défaut — mais elle doit
     * rester marginale, sinon on immobilise un doigt pendant que la carte
     * continue de taper.
     */
    const carte = repartirPiste(piste(regulier(60 * 8, 1), 60), DIFFICULTE.DIFFICILE);
    expect(carte.filter((n) => n.tenue).length / carte.length).toBeLessThan(0.1);
  });

  it('ne se chevauchent jamais, et ne se suivent pas coup sur coup', () => {
    // Une seule tenue à la fois : sinon deux doigts sont immobilisés pendant
    // que la carte continue de taper, ce qui n'est plus une figure mais un
    // handicap.
    const carte = repartirPiste(piste(regulier(60 * 8, 2), 60), DIFFICULTE.DIFFICILE);
    const tenues = carte.filter((n) => n.tenue);
    for (let i = 1; i < tenues.length; i += 1) {
      const avant = tenues[i - 1] as { fin: number };
      const apres = tenues[i] as { instant: number };
      expect(apres.instant - avant.fin)
        .toBeGreaterThanOrEqual(ECART_MIN_TENUES[DIFFICULTE.DIFFICILE] - 1e-9);
    }
  });

  it('finissent avant la note suivante de leur propre voie', () => {
    const carte = repartirPiste(piste(regulier(60 * 8, 1), 60), DIFFICULTE.DIFFICILE);
    for (const [i, n] of carte.entries()) {
      if (!n.tenue) continue;
      const suivante = carte.slice(i + 1).find((a) => a.voie === n.voie);
      if (suivante === undefined) continue;
      expect(n.fin).toBeLessThanOrEqual(suivante.instant + 1e-9);
    }
  });
});

describe('une carte écrite à la main', () => {
  const ecrite = (notes: readonly NoteCarte[]) => ({ ...piste(notes, 32), ecrite: true });

  it('est jouée telle quelle, sans rien retirer', () => {
    /*
     * Sans cela, l'éditeur ne servirait à rien : on poserait des notes, et la
     * machine en garderait la moitié en les redistribuant sur d'autres voies.
     */
    const notes = regulier(64 * SUBDIVISION, 2);
    const carte = repartirPiste(ecrite(notes), DIFFICULTE.FACILE);
    expect(carte).toHaveLength(notes.length);
    expect(carte.map((n) => n.voie)).toEqual(notes.map((n) => n.voie));
    expect(carte.map((n) => n.instant)).toEqual(notes.map((n) => n.instant));
  });

  it('ne change pas avec la difficulté demandée', () => {
    // La carte *est* sa difficulté : c'est le fichier qui la porte, pas le
    // bouton de l'accueil.
    const notes = regulier(64 * SUBDIVISION, 2);
    const compte = (d: Difficulte) => repartirPiste(ecrite(notes), d).length;
    expect(compte(DIFFICULTE.FACILE)).toBe(compte(DIFFICULTE.DIFFICILE));
  });

  it('garde les tenues et les doubles qu’on y a mises', () => {
    const aLaMain: NoteCarte[] = [
      { instant: 0, pas: 0, voie: 0, fin: 1, tenue: true, force: 1 },
      { instant: 2, pas: 16, voie: 1, fin: 2, tenue: false, force: 1 },
      { instant: 2, pas: 16, voie: 3, fin: 2, tenue: false, force: 1 },
    ];
    const carte = repartirPiste(ecrite(aLaMain), DIFFICULTE.NORMAL);
    expect(carte.filter((n) => n.tenue)).toHaveLength(1);
    expect(carte.filter((n) => n.instant === 2)).toHaveLength(2);
  });

  it('trie ce qu’on lui donne dans le désordre', () => {
    const melange: NoteCarte[] = [
      { instant: 2, pas: 16, voie: 1, fin: 2, tenue: false, force: 1 },
      { instant: 0, pas: 0, voie: 0, fin: 0, tenue: false, force: 1 },
      { instant: 1, pas: 8, voie: 2, fin: 1, tenue: false, force: 1 },
    ];
    expect(repartirPiste(ecrite(melange), DIFFICULTE.NORMAL).map((n) => n.instant))
      .toEqual([0, 1, 2]);
  });
});

describe('la carte rendue', () => {
  it('est triée par instant', () => {
    const carte = repartirPiste(piste(regulier(60 * 8, 1), 60), DIFFICULTE.DIFFICILE);
    for (let i = 1; i < carte.length; i += 1) {
      expect((carte[i] as { instant: number }).instant)
        .toBeGreaterThanOrEqual((carte[i - 1] as { instant: number }).instant);
    }
  });

  it('ne place aucune note hors des voies', () => {
    const carte = repartirPiste(piste(regulier(60 * 8, 1), 60), DIFFICULTE.DIFFICILE);
    for (const n of carte) {
      expect(n.voie).toBeGreaterThanOrEqual(0);
      expect(n.voie).toBeLessThan(NB_VOIES);
    }
  });

  it('supporte un morceau sans la moindre attaque', () => {
    expect(repartirPiste(piste([], 30), DIFFICULTE.DIFFICILE)).toEqual([]);
  });
});
