/**
 * L'analyse est testée sur des signaux **fabriqués**, dont on connaît la
 * réponse.
 *
 * C'est la seule façon d'avoir un avis sur du traitement du signal sans
 * écouter : on pose douze impulsions à des instants qu'on a choisis, et l'on
 * vérifie qu'on les retrouve à quelques millisecondes près. Un test sur un vrai
 * morceau ne dirait rien — on ne saurait pas ce qu'il faut trouver.
 */

import { describe, expect, it } from 'vitest';

import { calerGrille, chercherTempo, construireCarte, dureeSubdivision } from './grille.js';
import { detecterOnsets, fft, fluxSpectral } from './onsets.js';

const TAUX = 8_000;

/** Un signal avec une impulsion percussive à chacun des instants donnés. */
function signalAvecCoups(instants: readonly number[], duree: number, aigu = false): Float64Array {
  const s = new Float64Array(Math.round(duree * TAUX));
  for (const t of instants) {
    const debut = Math.round(t * TAUX);
    // Une salve courte qui décroît : c'est ce qu'est une attaque, et cela suffit
    // à créer la hausse d'énergie que le détecteur cherche.
    for (let i = 0; i < TAUX * 0.05 && debut + i < s.length; i += 1) {
      const enveloppe = Math.exp(-i / (TAUX * 0.008));
      const frequence = aigu ? 2600 : 180;
      s[debut + i] = (s[debut + i] as number)
        + Math.sin((2 * Math.PI * frequence * i) / TAUX) * enveloppe;
    }
  }
  return s;
}

describe('la transformée', () => {
  it('trouve une sinusoïde là où elle est', () => {
    const n = 64;
    const reel = new Float64Array(n);
    const imag = new Float64Array(n);
    // Huit périodes dans la fenêtre : l'énergie doit se concentrer sur le bac 8.
    for (let i = 0; i < n; i += 1) reel[i] = Math.sin((2 * Math.PI * 8 * i) / n);
    fft(reel, imag);

    const amplitudes = Array.from({ length: n / 2 }, (_, k) =>
      Math.hypot(reel[k] as number, imag[k] as number));
    const pic = amplitudes.indexOf(Math.max(...amplitudes));
    expect(pic).toBe(8);
  });

  it('rend une constante sur le seul bac zéro', () => {
    const n = 32;
    const reel = new Float64Array(n).fill(1);
    const imag = new Float64Array(n);
    fft(reel, imag);
    expect(reel[0]).toBeCloseTo(n, 9);
    for (let k = 1; k < n / 2; k += 1) {
      expect(Math.hypot(reel[k] as number, imag[k] as number)).toBeLessThan(1e-9);
    }
  });
});

describe('la détection d’attaques', () => {
  const attendus = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];

  it('retrouve les coups posés, et à peu près à l’heure', () => {
    const flux = fluxSpectral(signalAvecCoups(attendus, 5), TAUX);
    const onsets = detecterOnsets(flux, { marge: 1.5, ecartMin: 0.2 });

    expect(onsets.length).toBe(attendus.length);
    for (const [i, o] of onsets.entries()) {
      // Une fenêtre d'analyse dure 128 ms à ce taux : on ne peut pas être plus
      // précis que cela, et c'est bien assez pour caler une grille.
      expect(Math.abs(o.instant - (attendus[i] as number))).toBeLessThan(0.13);
    }
  });

  it('ne trouve rien dans du silence', () => {
    const flux = fluxSpectral(new Float64Array(TAUX * 3), TAUX);
    expect(detecterOnsets(flux)).toEqual([]);
  });

  it('ne trouve rien dans un son continu, qui n’a qu’une seule attaque', () => {
    const s = new Float64Array(TAUX * 3);
    for (let i = 0; i < s.length; i += 1) s[i] = Math.sin((2 * Math.PI * 440 * i) / TAUX);
    const flux = fluxSpectral(s, TAUX);
    // Au plus l'attaque du début : le reste ne monte jamais en énergie.
    expect(detecterOnsets(flux).length).toBeLessThanOrEqual(1);
  });

  it('range les coups aigus plus haut que les graves', () => {
    // C'est ce qui permet de mettre une grosse caisse à gauche et une cymbale à
    // droite : sans cette mesure, les voies seraient distribuées au hasard.
    const grave = detecterOnsets(fluxSpectral(signalAvecCoups([1, 2], 3, false), TAUX),
      { marge: 1.5, ecartMin: 0.2 });
    const aigu = detecterOnsets(fluxSpectral(signalAvecCoups([1, 2], 3, true), TAUX),
      { marge: 1.5, ecartMin: 0.2 });
    expect(aigu[0]?.brillance).toBeGreaterThan(grave[0]?.brillance ?? 0);
  });

  it('fusionne deux coups trop rapprochés pour être deux notes', () => {
    const flux = fluxSpectral(signalAvecCoups([1, 1.02], 3), TAUX);
    expect(detecterOnsets(flux, { marge: 1.5, ecartMin: 0.2 }).length).toBe(1);
  });
});

describe('le calage de la grille', () => {
  const onsets = (instants: readonly number[]) =>
    instants.map((instant) => ({ instant, force: 2, brillance: 500 }));

  it('trouve un décalage quand tout est posé dessus', () => {
    // 120 bpm, croches : un pas toutes les 0,25 s, décalé de 0,1.
    const grille = Array.from({ length: 24 }, (_, i) => 0.1 + i * 0.25);
    const calage = calerGrille(onsets(grille), 120, 2);
    expect(calage.accord).toBeCloseTo(1, 2);
    expect(calage.offset).toBeCloseTo(0.1, 2);
  });

  it('accroche nettement moins sur des instants qui ne suivent aucune pulsation', () => {
    // Sur dix points, le hasard suffit à en aligner neuf : la tolérance couvre
    // les deux tiers d'une subdivision. C'est donc une comparaison qu'il faut
    // faire, et sur assez de points pour que la statistique parle.
    const pas = dureeSubdivision(120, 4);
    const grille = Array.from({ length: 120 }, (_, i) => i * pas);
    // Une suite déterministe et sans rapport avec la pulsation.
    const epars = Array.from({ length: 120 }, (_, i) => (i * 0.1731) % 15);

    const surGrille = calerGrille(onsets(grille), 120, 4).accord;
    const auHasard = calerGrille(onsets(epars), 120, 4).accord;
    expect(surGrille).toBeCloseTo(1, 2);
    expect(auHasard).toBeLessThan(surGrille - 0.1);
  });

  it('préfère le vrai tempo à celui qu’on lui annonce', () => {
    // Le cas rencontré pour de bon : le catalogue annonce 142, le morceau est à
    // 143, et cet unique point d'écart fait dériver la grille d'une
    // double-croche en trente secondes.
    const pas = dureeSubdivision(143, 4);
    // Sur deux minutes, comme le vrai morceau : c'est la durée qui rend le point
    // d'écart visible, un extrait court laisse les deux tempos équivalents.
    const vrais = Array.from({ length: 1200 }, (_, i) => i * pas);
    const tempo = chercherTempo(onsets(vrais), 142, 4);

    expect(tempo.bpm).toBeCloseTo(143, 1);
    expect(tempo.accord).toBeGreaterThan(calerGrille(onsets(vrais), 142, 4).accord);
  });
});

describe('la carte de notes', () => {
  const pas = dureeSubdivision(120, 4);
  const brut = (instants: readonly number[], brillances?: readonly number[]) =>
    instants.map((instant, i) => ({
      instant, force: 2, brillance: brillances?.[i] ?? 500,
    }));

  it('range les attaques sur les subdivisions', () => {
    const notes = construireCarte(brut([0, pas, 2 * pas, 3 * pas]), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes.map((n) => n.pas)).toEqual([0, 1, 2, 3]);
  });

  it('jette ce qui ne tombe sur aucune subdivision', () => {
    // Un bruit à mi-chemin entre deux cases est une résonance ou un artefact :
    // l'inviter donnerait une note que rien ne justifie à l'oreille.
    const notes = construireCarte(brut([0, pas * 1.5, 2 * pas]), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes.map((n) => n.pas)).toEqual([0, 2]);
  });

  it('ne garde qu’une note par case', () => {
    const notes = construireCarte(brut([0, 0.01, 0.02]), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes).toHaveLength(1);
  });

  it('fait une tenue d’un coup suivi d’un silence', () => {
    const notes = construireCarte(brut([0, 8 * pas]), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes[0]?.tenue).toBe(true);
    // La queue s'arrête avant l'attaque suivante : sans cette respiration, on ne
    // sait plus s'il faut relâcher ou rester appuyé.
    expect(notes[0]?.fin).toBeLessThan(8 * pas);
  });

  it('ne fait pas de tenue quand les coups s’enchaînent', () => {
    const notes = construireCarte(brut([0, pas, 2 * pas]), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes.slice(0, 2).every((n) => !n.tenue)).toBe(true);
  });

  it('répartit les voies du grave à l’aigu', () => {
    const instants = Array.from({ length: 8 }, (_, i) => i * pas);
    const brillances = [100, 200, 300, 400, 500, 600, 700, 800];
    const notes = construireCarte(brut(instants, brillances), {
      bpm: 120, subdivision: 4, offset: 0, nbVoies: 4,
    });
    expect(notes[0]?.voie).toBe(0);
    expect(notes[notes.length - 1]?.voie).toBe(3);
    // Monotone : la piste doit dessiner la musique, pas la brouiller.
    for (let i = 1; i < notes.length; i += 1) {
      expect(notes[i]?.voie).toBeGreaterThanOrEqual(notes[i - 1]?.voie ?? 0);
    }
  });
});
