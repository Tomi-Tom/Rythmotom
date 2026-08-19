/**
 * Les quatre zones de frappe.
 *
 * ─── LA CIBLE EST LA COLONNE, PAS LA NOTE ───────────────────────────────────
 *
 * C'est la leçon de Bataillotom, où il n'y a pas de bouton « taper » mais un
 * feutre entier qui tape. Viser une pastille de vingt-six pixels qui descend
 * serait injouable au pouce ; ici toute la hauteur de la colonne répond, et il
 * n'y a plus rien à viser — on frappe *quand*, pas *où*.
 *
 * Sur un écran de 390, chaque colonne fait 97 px de large sur toute la hauteur.
 * La règle des 44 px est dépassée d'un facteur deux, ce qui est le minimum pour
 * un geste qui se répète deux fois par seconde.
 *
 * ─── `pointerdown`, ET RIEN D'AUTRE ─────────────────────────────────────────
 *
 * Pas de `click` : il n'arrive qu'au relâchement, ce qui ajouterait au geste la
 * durée pendant laquelle le doigt reste posé — soit cinquante à cent
 * millisecondes de retard, c'est-à-dire une fenêtre de jugement entière.
 *
 * `touch-action: none` est posé en CSS sur ces zones : sans lui, le navigateur
 * attend de savoir si le doigt va glisser avant de livrer l'évènement, et ce
 * délai suffit à faire rater toutes les notes.
 */

import { NB_VOIES } from '@rythmotom/engine';

import { couleurVoie } from '../rendu/piste.js';

/** Les touches de chaque voie, montrées sur grand écran seulement. */
const TOUCHES = ['D', 'F', 'J', 'K'];

interface Props {
  readonly onFrappe: (voie: number) => void;
  readonly onRelache: (voie: number) => void;
  readonly onEnfonce: (voie: number, enfonce: boolean) => void;
  readonly couleur: string;
}

export function Voies({ onFrappe, onRelache, onEnfonce, couleur }: Props) {
  return (
    <div className="voies" aria-hidden="true">
      {Array.from({ length: NB_VOIES }, (_, voie) => (
        <button
          key={voie}
          type="button"
          className="voies__zone"
          tabIndex={-1}
          style={{ ['--teinte' as string]: couleurVoie(couleur, voie, 0.85) }}
          onPointerDown={(ev) => {
            // Le pointeur est capturé pour que le relâchement nous revienne même
            // si le doigt a glissé sur la colonne voisine — sans quoi la zone
            // resterait allumée jusqu'à la frappe suivante.
            ev.currentTarget.setPointerCapture(ev.pointerId);
            onEnfonce(voie, true);
            onFrappe(voie);
          }}
          onPointerUp={() => { onEnfonce(voie, false); onRelache(voie); }}
          // `pointercancel` compte comme un relâchement : le système a repris
          // le doigt — appel entrant, geste de retour — et la tenue est perdue.
          // Ne rien faire laisserait la note sonner jusqu'à la sécurité.
          onPointerCancel={() => { onEnfonce(voie, false); onRelache(voie); }}
          onPointerLeave={(ev) => {
            // Sans capture, un doigt qui sort de la colonne n'enverrait jamais
            // son `pointerup` ici. La capture est posée à la frappe, mais un
            // navigateur peut la refuser : on double la sortie.
            if (ev.buttons === 0) return;
            onEnfonce(voie, false);
            onRelache(voie);
          }}
        >
          <span className="voies__touche">{TOUCHES[voie]}</span>
        </button>
      ))}
    </div>
  );
}
