/**
 * Le réglage de latence.
 *
 * Huit temps de métronome, on tape dessus, on garde la médiane. Le premier
 * temps de chaque mesure est marqué plus haut pour qu'on sache où l'on est.
 *
 * Deux détails qui décident de la qualité de la mesure :
 *
 * - **on jette les quatre premiers temps.** Ils servent à trouver le tempo, et
 *   les frappes qu'on y ferait mesureraient l'hésitation du début plutôt que la
 *   latence du matériel ;
 * - **le clic est sec et haut.** Un son à attaque molle ajouterait sa propre
 *   imprécision à celle qu'on essaie de mesurer.
 */

import { useEffect, useRef, useState } from 'react';

import { REFUS, calibrer, type Calibration, type Refus } from '@rythmotom/engine';

import { Synthe } from '../audio/synthe.js';
import { Fenetre } from '../clocher/Fenetre.js';
import { attente, voieDe } from './Jeu.logique.js';

/**
 * Le métronome bat à 80 : une période de 750 ms. Une sortie audio lente
 * (jusqu'à 375 ms) reste ainsi rattachée au bon temps, et le refus peut dire
 * son vrai retard au lieu de le prendre pour une avance.
 */
const TEMPO = 80;
const PERIODE = 60 / TEMPO;
/** Battements d'échauffement, non comptés. */
const ECHAUFFEMENT = 4;
/** Battements comptés. */
const MESURES = 8;

/** Ce que l'horloge dit quand elle refuse un réglage. */
export function messageDeRefus(refus: Refus | null, mediane: number): string {
  if (refus === REFUS.HORS_BORNES) {
    const ms = Math.round(Math.abs(mediane) * 1000);
    return mediane >= 0
      ? `Votre sortie audio a plus d’un quart de seconde de retard (≈ ${ms} ms). Un casque filaire ou les haut-parleurs rendront le jeu jouable.`
      : `Vos frappes tombent très en avance (≈ ${ms} ms) : écoutez le coup, puis frappez avec lui.`;
  }
  return 'Trop peu de frappes retenues — on n’a rien pu mesurer.';
}

interface Props {
  readonly volume: number;
  readonly onFini: (c: Calibration) => void;
  readonly onQuitter: () => void;
}

export function Calibration({ volume, onFini, onQuitter }: Props) {
  const [frappes, setFrappes] = useState(0);
  const [battement, setBattement] = useState(-ECHAUFFEMENT);
  /*
   * Ce que le métronome n'a pas pu mesurer.
   *
   * `null` tant que tout va bien. Sans cet état, `calibrer([])` rendait une
   * calibration à zéro retenue, l'écran repartait vers l'accueil sans un mot,
   * et le joueur héritait d'un jeu faux dont il croyait que c'était lui.
   */
  const [echec, setEchec] = useState<string | null>(null);
  /*
   * Le tour de métronome en cours.
   *
   * Il est dans les dépendances de l'effet : l'incrémenter rouvre un contexte,
   * reprogramme les douze clics et relance l'intervalle. Remettre les
   * compteurs à zéro n'aurait rien relancé — l'intervalle est fermé à la fin
   * du tour précédent.
   */
  const [tour, setTour] = useState(0);
  const etat = useRef({
    synthe: null as Synthe | null,
    origine: 0,
    ecarts: [] as number[],
    programmes: 0,
  });

  useEffect(() => {
    const AudioCtor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor === undefined) {
      setEchec('Ce navigateur ne sait pas produire de son : rien à mesurer.');
      return undefined;
    }
    setEchec(null);

    const ctx = new AudioCtor();
    const synthe = new Synthe(ctx);
    synthe.reglerVolume(volume);
    etat.current.synthe = synthe;
    etat.current.ecarts = [];
    etat.current.programmes = 0;

    const origine = ctx.currentTime + 0.6;
    etat.current.origine = origine;
    void ctx.resume();

    const total = ECHAUFFEMENT + MESURES;
    const reveil = window.setInterval(() => {
      const e = etat.current;
      // Même ordonnanceur à anticipation que le jeu : le métronome sur lequel on
      // mesure une latence ne peut pas, lui-même, en avoir une.
      while (e.programmes < total
        && origine + e.programmes * PERIODE < ctx.currentTime + 0.12) {
        synthe.clic(origine + e.programmes * PERIODE, e.programmes % 4 === 0);
        e.programmes += 1;
      }
      setBattement(Math.floor((ctx.currentTime - origine) / PERIODE) - ECHAUFFEMENT);

      if (ctx.currentTime > origine + (total + 1) * PERIODE) {
        window.clearInterval(reveil);
        // La sortie audio du moment est rangée avec le réglage : si l'on change
        // de casque, la partie suivante saura de combien corriger.
        const sortie = ctx.outputLatency || ctx.baseLatency || undefined;
        const resultat = calibrer(e.ecarts, sortie);
        if (resultat.refus !== null || resultat.retenues === 0) {
          setEchec(messageDeRefus(resultat.refus, resultat.mediane));
          return;
        }
        // On ne range que le réglage, pas le compte rendu de la mesure.
        const { decalage, retenues, dispersion } = resultat;
        onFini(resultat.sortie === undefined
          ? { decalage, retenues, dispersion }
          : { decalage, retenues, dispersion, sortie: resultat.sortie });
      }
    }, 25);

    return () => {
      window.clearInterval(reveil);
      void ctx.close();
      etat.current.synthe = null;
    };
  }, [volume, onFini, tour]);

  const taper = (quand?: number) => {
    const e = etat.current;
    if (e.synthe === null) return;
    // Daté par le geste, comme en jeu : la mesure ne dépend pas de la charge.
    const depuis = e.synthe.ctx.currentTime - e.origine - attente(quand);
    const indice = Math.round(depuis / PERIODE);
    if (indice < ECHAUFFEMENT) return; // échauffement : on ne compte pas

    e.ecarts.push(depuis - indice * PERIODE);
    setFrappes(e.ecarts.length);
    navigator.vibrate?.(8);
  };

  useEffect(() => {
    const surTouche = (ev: KeyboardEvent) => {
      if (ev.repeat || voieDe(ev) === undefined) return;
      taper(ev.timeStamp);
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
    // `taper` ferme sur `etat.current`, jamais sur une valeur périmée : pas de
    // dépendance à lister.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recommencer = () => {
    setFrappes(0);
    setBattement(-ECHAUFFEMENT);
    setTour((t) => t + 1);
  };

  const reste = Math.max(0, MESURES - frappes);

  return (
    <Fenetre titre="Mettre l’horloge à l’heure" onFermer={onQuitter} className="fenetre--calibration">
      <p className="ecran__texte">
        La cloche bat douze coups. Frappez <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>,
        ou le cadran, <strong>sur chaque coup</strong>. Les quatre premiers ne comptent pas&nbsp;:
        ils sont là pour trouver le tempo.
      </p>

      {echec !== null ? (
        <div className="calibration__echec" role="alert">
          <p>{echec} On recommence&nbsp;?</p>
          <button type="button" className="fenetre__action" onClick={recommencer}>Recommencer</button>
        </div>
      ) : (
        <button type="button" className="calibration__cible" onPointerDown={(ev) => taper(ev.timeStamp)}>
          <span className="calibration__coups" aria-hidden="true">
            {Array.from({ length: MESURES }, (_, i) => (
              <i key={i} className={i < frappes ? 'compte' : battement >= i ? 'sonne' : ''} />
            ))}
          </span>
          <span className={`calibration__pastille ${battement >= 0 ? 'bat' : ''}`} key={battement} />
          <span className="calibration__compte">
            {battement < 0 ? 'On écoute…' : reste > 0 ? `Encore ${reste}` : 'C’est noté'}
          </span>
        </button>
      )}

      <p className="ecran__note">
        Entre votre doigt et le haut-parleur, il y a le navigateur, le système et parfois
        un casque sans fil. Sans ce réglage, le jeu est faux — et l’on croit que c’est soi.
      </p>
    </Fenetre>
  );
}
