/**
 * Ce que l'écran de jeu manipule, quelle que soit la sorte de morceau.
 *
 * Deux mondes très différents — une partition qu'on synthétise, un fichier
 * qu'on lit — et un seul écran de jeu. Plutôt que de le remplir de `if`, on les
 * ramène ici à ce qu'ils ont en commun : une durée, une couleur, des notes à
 * frapper, une horloge, et deux gestes — « on a touché », « on a raté ».
 *
 * Tout le reste du client ignore la différence, y compris le jugement, le
 * rendu et la calibration. C'est ce qui a permis d'ajouter les enregistrements
 * sans toucher une ligne du moteur de jeu.
 */

import {
  DIFFICULTES, dureeDe as dureeMorceau, instantDe, lireVoyelles, niveauDe, repartir, repartirPiste,
  secondesParPas, TIMBRE, voyelleDe, VOYELLES_POUPEE,
  type Difficulte, type Morceau, type NoteDeVoie,
} from '@rythmotom/engine';

import { Chef } from '../audio/chef.js';
import { Lecteur } from '../audio/lecteur.js';
import { Synthe } from '../audio/synthe.js';
import { niveauDeBande } from '../pistes/niveaux.js';
import { chargerCarte, type Etiquette } from '../pistes/index.js';

export type Epreuve =
  | { readonly sorte: 'synthese'; readonly morceau: Morceau }
  | { readonly sorte: 'enregistrement'; readonly piste: Etiquette };

export const epreuveSynthese = (morceau: Morceau): Epreuve => ({ sorte: 'synthese', morceau });
export const epreuveEnregistree = (piste: Etiquette): Epreuve =>
  ({ sorte: 'enregistrement', piste });

export const idDe = (e: Epreuve): string =>
  e.sorte === 'synthese' ? e.morceau.id : e.piste.id;

export const titreDe = (e: Epreuve): string =>
  e.sorte === 'synthese' ? e.morceau.titre : e.piste.titre;

export const sousTitreDe = (e: Epreuve): string =>
  e.sorte === 'synthese' ? e.morceau.sousTitre : e.piste.sousTitre;

export const couleurDe = (e: Epreuve): string =>
  e.sorte === 'synthese' ? e.morceau.couleur : e.piste.couleur;

export const dureeDe = (e: Epreuve): number =>
  e.sorte === 'synthese' ? dureeMorceau(e.morceau) : e.piste.duree;

export const tempoDe = (e: Epreuve): number =>
  e.sorte === 'synthese' ? e.morceau.tempoBpm : e.piste.tempoBpm;

/**
 * Le niveau affiché au menu, de 1 à 15.
 *
 * Calculé pour une partition, dont tout est déjà dans le paquet ; **lu dans une
 * table** pour un enregistrement, dont la carte n'arrive qu'au lancement. Les
 * calculer là aussi ferait télécharger trois cents kilo-octets de cartes pour
 * ouvrir le menu, et l'on n'a besoin que de trente-six nombres.
 */
export const niveauDeLEpreuve = (e: Epreuve, d: Difficulte): number | null => {
  if (e.sorte === 'synthese') {
    return niveauDe(repartir(e.morceau, d).aJouer, dureeMorceau(e.morceau));
  }
  // Un morceau apporté n'est dans aucune table : sa carte est là, on calcule.
  const { carte, niveaux } = e.piste;
  if (carte !== undefined) return niveauDe(repartirPiste(carte, d), carte.duree);
  // Le répertoire personnel apporte les siens, calculés hors ligne.
  const rang = DIFFICULTES.indexOf(d);
  if (niveaux !== undefined && niveaux[rang] !== undefined) return niveaux[rang] as number;
  return niveauDeBande(e.piste.id, d);
};

/**
 * Les notes que le joueur doit frapper.
 *
 * Immédiates pour une partition — elle est déjà là — et **allées chercher**
 * pour un enregistrement, dont la carte pèse trop pour entrer dans le premier
 * écran. C'est la seule asymétrie que l'écran de jeu voit, et elle tient dans
 * une promesse.
 */
export const notesDe = async (e: Epreuve, d: Difficulte): Promise<readonly NoteDeVoie[]> =>
  e.sorte === 'synthese'
    ? repartir(e.morceau, d).aJouer
    : repartirPiste(await chargerCarte(e.piste), d);

/** La durée d'une mesure, en secondes : c'est elle qui fait respirer la ligne. */
export const mesureDe = (e: Epreuve): number =>
  e.sorte === 'synthese'
    ? instantDe(e.morceau, e.morceau.pasParTemps * e.morceau.tempsParMesure)
    : (60 / e.piste.tempoBpm) * 4;

/**
 * La machine qui fait sonner l'épreuve.
 *
 * Les deux implémentations exposent la même chose ; c'est cette interface, et
 * non la sorte du morceau, que l'écran de jeu connaît.
 */
export interface Meneur {
  /** Charge ce qui doit l'être, et rend les notes à jouer. */
  preparer(): Promise<readonly NoteDeVoie[]>;
  demarrer(origine: number): void;
  arreter(): void;
  /** Secondes depuis le début du morceau ; négatif avant le départ. */
  position(): number;
  /** L'instant courant du contexte audio, pour programmer un relâchement. */
  maintenant(): number;
  /** Ce qui sonne quand le joueur touche une note. */
  frapper(note: NoteDeVoie): { relacher: (t: number) => void } | null;
  /** Ce qui se passe quand il rate. */
  rater(): void;
  /** L'analyseur à brancher sur l'oscilloscope de fond. */
  analyseur(): AnalyserNode;
  reglerVolume(v: number): void;
  fermer(): void;
}

/** Le meneur d'un morceau synthétisé : le chef d'orchestre et le synthé. */
export function meneurDeSynthese(ctx: AudioContext, morceau: Morceau, d: Difficulte): Meneur {
  const synthe = new Synthe(ctx);
  const { machine } = repartir(morceau, d);
  const chef = new Chef(synthe, morceau, machine);

  // Le rang de chaque note dans la mélodie entière, pour que la voyelle chantée
  // ne dépende pas de la difficulté choisie.
  const voyelles = lireVoyelles(VOYELLES_POUPEE);
  const rang = new Map(morceau.melodie.notes.map((n, i) => [n.pas, i]));

  return {
    preparer: () => Promise.resolve(repartir(morceau, d).aJouer),
    demarrer: (origine) => chef.demarrer(origine),
    arreter: () => chef.arreter(),
    position: () => chef.position(),
    maintenant: () => ctx.currentTime,
    frapper: (note) => {
      // La note sonne **à l'instant du tap**, jamais recalée sur la grille :
      // c'est la seule façon d'entendre son propre décalage.
      const duree = note.note.duree * secondesParPas(morceau);

      if (morceau.melodie.timbre === TIMBRE.VOIX) {
        // La voix chante la durée écrite, et se coupe si l'on relâche avant la
        // fin : c'est ce qui rend la tenue audible sur ce morceau-là.
        const chant = synthe.voix(
          note.note.midi, voyelleDe(voyelles, rang.get(note.note.pas) ?? 0),
          ctx.currentTime, duree, morceau.melodie.volume,
        );
        return note.tenue ? chant : null;
      }

      if (note.tenue) {
        return synthe.noteTenue(
          morceau.melodie.timbre, note.note.midi, ctx.currentTime, morceau.melodie.volume,
        );
      }
      synthe.note(
        morceau.melodie.timbre, note.note.midi, ctx.currentTime, duree, morceau.melodie.volume,
      );
      return null;
    },
    // Rien à faire : le silence *est* le retour. La note qu'on n'a pas frappée
    // ne sonne pas, et le trou dans la mélodie s'entend tout seul.
    rater: () => {},
    analyseur: () => synthe.analyseur,
    reglerVolume: (v) => synthe.reglerVolume(v),
    fermer: () => chef.arreter(),
  };
}

/** Le meneur d'un enregistrement : le lecteur, et un clic sur la frappe. */
export function meneurEnregistre(ctx: AudioContext, piste: Etiquette, d: Difficulte): Meneur {
  const lecteur = new Lecteur(ctx);
  // Un synthé minimal, uniquement pour le clic de frappe : sur un
  // enregistrement il n'y a pas de note à jouer, mais un geste sans retour
  // sonore se ressent comme une commande qui n'a pas pris.
  const synthe = new Synthe(ctx);
  synthe.sortie.disconnect();
  synthe.sortie.connect(lecteur.sortie);

  return {
    // La carte et l'audio partent ensemble : l'un sans l'autre ne sert à rien,
    // et les enchaîner doublerait l'attente.
    preparer: async () => {
      const [carte] = await Promise.all([chargerCarte(piste), lecteur.charger(piste.fichier)]);
      return repartirPiste(carte, d);
    },
    demarrer: (origine) => lecteur.demarrer(origine),
    arreter: () => lecteur.arreter(),
    position: () => lecteur.position(),
    maintenant: () => ctx.currentTime,
    frapper: () => {
      synthe.clic(ctx.currentTime, false);
      return null;
    },
    rater: () => lecteur.assourdir(),
    analyseur: () => lecteur.analyseur,
    reglerVolume: (v) => {
      lecteur.reglerVolume(v);
      synthe.reglerVolume(v * 0.5);
    },
    fermer: () => lecteur.fermer(),
  };
}

export function meneurDe(ctx: AudioContext, e: Epreuve, d: Difficulte): Meneur {
  return e.sorte === 'synthese'
    ? meneurDeSynthese(ctx, e.morceau, d)
    : meneurEnregistre(ctx, e.piste, d);
}
