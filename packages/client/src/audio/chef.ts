/**
 * Le chef : qui joue quoi, et quand.
 *
 * ─── L'ORDONNANCEUR À ANTICIPATION ──────────────────────────────────────────
 *
 * Un réveil bat toutes les 25 ms, regarde les 120 ms à venir, et programme dans
 * Web Audio tout ce qui y tombe. Une fois programmé, un évènement est placé à
 * l'échantillon près par le moteur audio, dans son propre fil : une image
 * sautée, un ramasse-miettes, une animation coûteuse ne peuvent plus le
 * décaler.
 *
 * C'est le seul patron correct, et l'erreur qu'il évite mérite d'être nommée :
 * jouer les notes depuis `requestAnimationFrame` marche très bien sur la machine
 * du développeur et produit un morceau qui boite dès que l'écran n'est pas à
 * 60 Hz — c'est-à-dire chez la moitié des joueurs.
 *
 * ─── CE QUI EST EN RETARD EST ABANDONNÉ, PAS RATTRAPÉ ───────────────────────
 *
 * Un onglet passé en arrière-plan voit ses minuteries ralenties à une par
 * seconde. Au retour, le chef découvre une seconde de musique à programmer dans
 * le passé. La jouer d'un coup donnerait une bouillie, et la décaler ferait
 * dériver le morceau par rapport à l'horloge sur laquelle le joueur est jugé.
 * On l'abandonne : le morceau reprend là où il en est, avec un trou. C'est la
 * seule option qui garde l'accompagnement calé sur le jugement.
 */

import {
  instantDe, lireVoyelles, TIMBRE, voyelleDe, VOYELLES_POUPEE,
  type Frappe, type Morceau, type Note, type PisteNotes,
} from '@rythmotom/engine';

import type { Synthe } from './synthe.js';

/** Période du réveil, en millisecondes. */
const PERIODE_MS = 25;
/** Fenêtre programmée à chaque réveil, en secondes. */
const ANTICIPATION = 0.12;
/** Au-delà, l'évènement est trop en retard pour être joué : on le laisse. */
const RETARD_TOLERE = 0.05;

interface Evenement {
  /** Secondes depuis le début du morceau. */
  readonly quand: number;
  readonly jouer: (instant: number) => void;
}

export class Chef {
  private readonly synthe: Synthe;
  private readonly evenements: readonly Evenement[];
  private prochain = 0;
  private reveil: number | null = null;
  /** Instant audio du pas zéro. */
  private origine = 0;

  constructor(synthe: Synthe, morceau: Morceau, machine: readonly Note[]) {
    this.synthe = synthe;
    this.evenements = assembler(morceau, machine, synthe);
  }

  /**
   * Lance le morceau, l'origine étant donnée dans le référentiel audio.
   *
   * On la reçoit plutôt que de la fabriquer ici : le jeu doit connaître
   * l'origine *avant* que la musique ne commence, pour placer les notes à
   * l'écran pendant le décompte.
   */
  demarrer(origine: number): void {
    this.origine = origine;
    this.prochain = 0;
    this.arreter();
    this.reveil = window.setInterval(() => this.servir(), PERIODE_MS);
    this.servir();
  }

  arreter(): void {
    if (this.reveil !== null) {
      window.clearInterval(this.reveil);
      this.reveil = null;
    }
  }

  /** Où en est le morceau, en secondes depuis son début. Négatif avant le départ. */
  position(): number {
    return this.synthe.ctx.currentTime - this.origine;
  }

  /** Tout a-t-il été joué ? */
  fini(): boolean {
    return this.prochain >= this.evenements.length;
  }

  private servir(): void {
    const maintenant = this.synthe.ctx.currentTime;
    const horizon = maintenant + ANTICIPATION;

    while (this.prochain < this.evenements.length) {
      const e = this.evenements[this.prochain] as Evenement;
      const instant = this.origine + e.quand;
      if (instant > horizon) break;

      this.prochain += 1;
      if (instant < maintenant - RETARD_TOLERE) continue; // l'onglet dormait
      e.jouer(instant);
    }
  }
}

/**
 * Met bout à bout tout ce qui doit sonner, dans l'ordre du temps.
 *
 * Le tri est fait une fois, à la construction : le réveil n'a plus qu'à avancer
 * un curseur, ce qui rend son coût indépendant de la longueur du morceau.
 */
function assembler(m: Morceau, machine: readonly Note[], synthe: Synthe): Evenement[] {
  const evenements: Evenement[] = [];
  const secondesParPas = instantDe(m, 1);

  const ajouterPiste = (piste: PisteNotes) => {
    for (const n of piste.notes) {
      evenements.push({
        quand: instantDe(m, n.pas),
        jouer: (t) => synthe.note(piste.timbre, n.midi, t, n.duree * secondesParPas, piste.volume),
      });
    }
  };

  for (const piste of m.accompagnement) ajouterPiste(piste);

  // Les notes que le joueur ne tient pas, jouées par la machine avec le timbre
  // de la mélodie mais en retrait : on doit entendre que ce n'est pas nous.
  //
  // La voyelle suit le **rang de la note dans la mélodie entière**, et non le
  // rang dans ce qui reste à la machine : sinon la suite chantée changerait
  // avec la difficulté, et le morceau ne dirait plus la même chose selon la
  // part qu'on en prend.
  const voyelles = lireVoyelles(VOYELLES_POUPEE);
  const rang = new Map(m.melodie.notes.map((n, i) => [n.pas, i]));

  for (const n of machine) {
    evenements.push({
      quand: instantDe(m, n.pas),
      jouer: (t) => {
        if (m.melodie.timbre === TIMBRE.VOIX) {
          synthe.voix(
            n.midi, voyelleDe(voyelles, rang.get(n.pas) ?? 0), t,
            n.duree * secondesParPas, m.melodie.volume * 0.5,
          );
        } else {
          synthe.note(
            m.melodie.timbre, n.midi, t, n.duree * secondesParPas, m.melodie.volume * 0.55,
          );
        }
      },
    });
  }

  for (const f of m.batterie as readonly Frappe[]) {
    evenements.push({ quand: instantDe(m, f.pas), jouer: (t) => synthe.percussion(f.percussion, t) });
  }

  evenements.sort((a, b) => a.quand - b.quand);
  return evenements;
}
