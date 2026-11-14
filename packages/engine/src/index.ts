/**
 * Le moteur de Rythmotom.
 *
 * Rien ici ne connaît le DOM, Web Audio, ni la moindre milliseconde d'horloge
 * réelle. Ce paquet sait ce qu'est un morceau, où tombe chaque note, ce que vaut
 * une frappe et comment on corrige une latence — et il le sait de façon
 * exécutable en Node, donc testable sans navigateur.
 *
 * Le client, lui, fait sonner et fait voir. Il ne décide de rien.
 */

export {
  calibrer, corriger, median, suivreLaSortie, SANS_CALIBRATION, ECART_ABERRANT, ECART_SORTIE,
  FRAPPES_MINIMUM, DECALAGE_MIN, DECALAGE_MAX, REFUS,
} from './calibration.js';
export type { Calibration, Mesure, Refus, Suivi } from './calibration.js';

export {
  ANTICIPATION_DEFAUT, ANTICIPATION_MAX, ANTICIPATION_MIN,
  avancementDe, visible,
} from './defilement.js';

export { frequenceDe, midiDe, nomDe, NoteIllisible, LA_DIAPASON_HZ } from './gamme.js';

export { echues, FENETRE, FENETRE_QUEUE, juger, jugerQueue, VERDICT, viser } from './jugement.js';
export type { Verdict } from './jugement.js';

export { compterPas, lireBatterie, lireNotes, PartitionIllisible } from './notation.js';
export type { Cadre } from './notation.js';

export { composer, fois, suite } from './atelier.js';
export type { Brouillon, PisteEcrite } from './atelier.js';

export {
  dernierPas, dureeDe, instantDe, pasParMesure, PERCUSSION, secondesParPas, TIMBRE,
} from './partition.js';
export type { Frappe, Morceau, Note, Percussion, PisteNotes, Timbre } from './partition.js';

export {
  COMPTE_NEUF, compter, MULTIPLICATEUR_MAX, multiplicateurDe, POINTS, precisionDe,
  RANGS, rangDe, sansFaute, SERIE_PAR_CRAN, toutParfait,
} from './score.js';
export type { Compte, Rang } from './score.js';

export {
  auJoueur, DIFFICULTE, DIFFICULTES, hauteursDe, NB_VOIES, PAS_TENUE_MIN, repartir,
  tableDesVoies, voieDe,
} from './voies.js';
export type { Difficulte, NoteDeVoie, Repartition, TableDesVoies } from './voies.js';

export {
  detecterOnsets, fft, fluxSpectral, FENETRE as FENETRE_FFT, SAUT,
} from './onsets.js';
export type { Flux, Onset, ReglagesOnsets } from './onsets.js';

export {
  calerGrille, chercherTempo, chercherTempoLibre, construireCarte, dureeSubdivision,
} from './grille.js';
export type { Calage, NoteCarte, ReglagesCarte, Tempo } from './grille.js';

export {
  CRETE, CREUX, DENSITE_MOYENNE, DUREE_TENUE_MAX, DUREE_TENUE_MIN, ECART_MIN_DOUBLES,
  ECART_MIN_TENUES, ECART_MIN_VOIE, PART_DOUBLES, PAS_TENUE_CARTE, repartirPiste,
} from './piste.js';
export type { Licence, Piste } from './piste.js';

export { NIVEAU_MAX, NIVEAU_MIN, niveauDe } from './niveau.js';

export {
  apparier, ECART_DUREE_MAX, empreinteDe, normaliserNom,
} from './appariement.js';
export type { EntreeAppariement } from './appariement.js';

export {
  CarteIllisible, deplier, ecrireCarteJSON, lireCarteJSON, plier,
} from './carte.js';
export type { CarteJSON, CarteLue, NoteJSON } from './carte.js';

export {
  ECART_RAFALE, FIGURES, FIGURES_PAR_MORCEAU, NOTES_AVANT_DEMI_MESURE, NOTES_MAX_PAR_FIGURE, RAFALE_MIN,
  graineDe, grammaireDe, hacher, poserFigures, rafalesDe,
} from './figures.js';
export type { Figure, NoteAPlacer } from './figures.js';

export { anticipationDe, VITESSES, vitesseDe } from './defilement.js';

export {
  FORMANTS, lireVoyelles, VOYELLE, voyelleDe,
} from './voyelles.js';
export type { Formants, Voyelle } from './voyelles.js';

export {
  KLAXON, morceauDe, ORAGE_SEC, POUPEE, REPERTOIRE, VEILLEUSE, VOYELLES_POUPEE,
} from './morceaux/index.js';

/** Le nom du jeu, en un seul endroit. */
export const NOM_DU_JEU = 'Rythmotom';
export const IDENTIFIANT = 'rythmotom';
