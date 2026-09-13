/**
 * L'écran de jeu.
 *
 * ─── DEUX HORLOGES, ET UNE SEULE FAIT AUTORITÉ ──────────────────────────────
 *
 * `requestAnimationFrame` sert à **dessiner**, et à rien d'autre. Chaque image
 * demande sa position au meneur — donc à l'horloge audio — plutôt que
 * d'accumuler un compteur : un compteur d'images dérive de quelques
 * millisecondes par seconde, ce qui ne se voit pas tout de suite et finit par
 * faire tomber les notes à côté du son sans qu'on comprenne pourquoi.
 *
 * Un tap est jugé sur la position lue **dans le gestionnaire d'évènement**, au
 * plus près du geste.
 *
 * ─── LE MENEUR CACHE LA SORTE DU MORCEAU ────────────────────────────────────
 *
 * Cet écran ne sait pas s'il joue une partition synthétisée ou un fichier : il
 * demande une position, annonce les frappes et les ratés, et le meneur décide
 * de ce que cela produit — une note qui sonne, ou une musique qui recule.
 *
 * ─── L'ÉTAT DE LA PARTIE VIT DANS DES RÉFÉRENCES ────────────────────────────
 *
 * Les notes jugées, la série, le curseur changent plusieurs fois par seconde et
 * n'ont aucune raison de provoquer un rendu React. Seul le bandeau passe par un
 * état, et il est rafraîchi à la frappe, pas à l'image.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  COMPTE_NEUF, VERDICT, VITESSES, anticipationDe, compter, corriger, echues, juger, jugerQueue,
  vitesseDe,
  precisionDe, rangDe, viser,
  type Calibration, type Compte, type Difficulte, type NoteDeVoie, type Rang,
} from '@rythmotom/engine';

import { serieCassee } from '../audio/bruitages.js';
import { Bandeau } from '../composants/Bandeau.js';
import { Annonce } from '../composants/Annonce.js';
import { Decompte } from '../composants/Decompte.js';
import { Points } from '../composants/Points.js';
import { Serie } from '../composants/Serie.js';
import { Voies } from '../composants/Voies.js';
import {
  couleurDe, dureeDe, meneurDe, mesureDe, sousTitreDe, titreDe,
  type Epreuve, type Meneur,
} from '../lib/epreuve.js';
import { libelleDe } from '../lib/presentation.js';
import { dessiner, type Cicatrice, type Eclat } from '../rendu/piste.js';
import { clorreLesTenues } from './Jeu.logique.js';

/** Combien de temps on laisse tourner après la dernière note. */
const QUEUE = 1.6;

/** Les temps du décompte d'entrée. Quatre : une mesure, celle du morceau. */
const BATTEMENTS = 4;

/** En dessous, il n'y avait pas de série à casser : le même seuil que `Serie`. */
const SERIE_AUDIBLE = 5;

/** Sonne la chute si une série digne de ce nom vient de tomber. */
function sonnerLaCassure(avant: number, apres: number): void {
  if (avant >= SERIE_AUDIBLE && apres === 0) serieCassee();
}

/** Une tenue en cours : la note, la voix qui sonne, et jusqu'où il faut tenir. */
interface EnCours {
  readonly indice: number;
  readonly fin: number;
  readonly voix: { relacher: (t: number) => void } | null;
}

export interface Resultat {
  readonly compte: Compte;
  readonly precision: number;
  readonly rang: Rang;
  /**
   * Les instants, en secondes, des notes manquées ou lâchées.
   *
   * Le compte dit combien ; ceci dit **où**, et c'est ce que l'écran de
   * résultat met en frise. L'information existait déjà — `ratees` sert au
   * dessin de la piste — elle n'était simplement pas rendue à la fin.
   */
  readonly ratees: readonly number[];
  /** La durée du morceau, pour situer les ratés dessus. */
  readonly duree: number;
}

interface Props {
  readonly epreuve: Epreuve;
  readonly difficulte: Difficulte;
  readonly calibration: Calibration;
  readonly anticipation: number;
  readonly volume: number;
  readonly onFini: (r: Resultat) => void;
  readonly onQuitter: () => void;
  /** Remonte la vitesse réglée en cours de partie, pour la retenir. */
  readonly onAnticipation: (a: number) => void;
}

export function Jeu({
  epreuve, difficulte, calibration, anticipation, volume, onFini, onQuitter, onAnticipation,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /*
   * La vitesse se règle **en jouant**.
   *
   * C'est le seul moment où l'on sait si elle convient : une carte paraît
   * lisible à l'arrêt et devient un mur dès que ça défile. Il fallait jusqu'ici
   * quitter la partie, changer au menu, relancer — donc réécouter l'intro à
   * chaque essai, ce qui décourage de chercher le bon réglage.
   *
   * La valeur vit dans un état local *et* dans la référence lue par la boucle :
   * l'état sert à l'affichage, la référence à ne pas relancer l'audio. Faire
   * dépendre l'effet principal de l'anticipation redémarrait le morceau à
   * chaque cran.
   */
  const [vue, setVue] = useState(anticipation);
  const [compte, setCompte] = useState<Compte>(COMPTE_NEUF);
  const [annonce, setAnnonce] = useState<
    { texte: string; voie: number; cle: number } | null
  >(null);
  const [etape, setEtape] = useState<'chargement' | 'pret'>('chargement');
  /*
   * La part du morceau déjà jouée, et le battement du décompte.
   *
   * Tenues à l'image comme le compte et l'annonce : la boucle de dessin est la
   * seule à connaître la position de l'horloge audio, et React ne saurait pas
   * la lire autrement.
   */
  const [progression, setProgression] = useState(0);
  /** Le battement du décompte : 0 à 3 pendant l'entrée, 4 dès qu'on joue. */
  const [battement, setBattement] = useState(BATTEMENTS);
  const [panne, setPanne] = useState<string | null>(null);

  const etat = useRef({
    anticipation,
    meneur: null as Meneur | null,
    notes: [] as readonly NoteDeVoie[],
    jugees: new Set<number>(),
    /*
     * Les notes manquées, distinctes de celles qu'on a frappées.
     *
     * Une note touchée disparaît, remplacée par son éclat : c'est le geste qui
     * l'a fait partir, et le voir s'évaporer est la récompense. Une note
     * **manquée** doit au contraire continuer sa course et sortir de l'écran par
     * le bas. Les deux étaient confondues dans `jugees`, si bien que rater
     * faisait littéralement disparaître la note sous les yeux du joueur — on ne
     * voyait pas ce qu'on avait laissé passer, et une rafale ratée effaçait un
     * bout de la piste.
     */
    ratees: new Set<number>(),
    curseur: 0,
    compte: COMPTE_NEUF,
    eclats: [] as Eclat[],
    /** Les marques ambrées que les notes manquées laissent sur la ligne. */
    cicatrices: [] as Cicatrice[],
    /** L'instant de la dernière manque : il couche l'onde un tiers de seconde. */
    derniereManque: null as number | null,
    enfoncees: [false, false, false, false],
    tenues: [null, null, null, null] as (EnCours | null)[],
    onde: null as Uint8Array<ArrayBuffer> | null,
    /* Les deux images précédentes du tracé, pour la rémanence du phosphore. */
    ondePrecedente: null as Uint8Array<ArrayBuffer> | null,
    ondeAvantPrecedente: null as Uint8Array<ArrayBuffer> | null,
    fini: false,
  });

  // La boucle lit cette référence à chaque image ; l'état, lui, sert à
  // l'affichage. Les deux doivent rester d'accord.
  etat.current.anticipation = vue;

  const frapper = useCallback((voie: number) => {
    const e = etat.current;
    const meneur = e.meneur;
    if (meneur === null || e.fini) return;

    const brut = meneur.position();
    if (brut < 0) return; // le morceau n'a pas commencé
    const instant = corriger(brut, calibration);
    const cible = viser(e.notes, e.jugees, voie, instant);

    if (cible === null) {
      e.compte = compter(e.compte, VERDICT.DANS_LE_VIDE);
      e.eclats.push({ voie, quand: brut, qualite: 0 });
      setCompte(e.compte);
      return;
    }

    const note = e.notes[cible];
    if (note === undefined) return;

    const verdict = juger(note.instant - instant);
    e.jugees.add(cible);
    const serieAvant = e.compte.serie;
    e.compte = compter(e.compte, verdict);
    sonnerLaCassure(serieAvant, e.compte.serie);

    const voix = meneur.frapper(note);
    if (note.tenue) e.tenues[voie] = { indice: cible, fin: note.fin, voix };

    e.eclats.push({
      voie, quand: brut,
      qualite: verdict === VERDICT.PARFAIT ? 1 : verdict === VERDICT.BIEN ? 0.7 : 0.4,
    });
    setCompte(e.compte);
    setAnnonce({ texte: libelleDe(verdict), voie, cle: performance.now() });

    // Le même retour haptique que Bataillotom : huit millisecondes, assez pour
    // sentir que le geste a été pris, trop court pour être un buzz.
    navigator.vibrate?.(8);
  }, [calibration]);

  /** Le doigt se lève : s'il tenait une note, c'est ici qu'on juge la queue. */
  const relacher = useCallback((voie: number) => {
    const e = etat.current;
    const tenue = e.tenues[voie];
    if (tenue === undefined || tenue === null || e.meneur === null) return;
    e.tenues[voie] = null;

    const brut = e.meneur.position();
    tenue.voix?.relacher(e.meneur.maintenant());

    const verdict = jugerQueue(tenue.fin, corriger(brut, calibration));
    const serieAvant = e.compte.serie;
    e.compte = compter(e.compte, verdict);
    sonnerLaCassure(serieAvant, e.compte.serie);
    if (verdict === VERDICT.LACHEE) {
      e.meneur.rater();
      /*
       * Une tenue lâchée trop tôt reste à l'écran jusqu'à sa fin.
       *
       * Sans cela, le ruban s'évanouissait à l'instant où le doigt se levait :
       * on lâchait une tenue de deux secondes et la moitié restante
       * disparaissait d'un coup, ce qui ressemble à un bogue d'affichage bien
       * plus qu'à une sanction. Elle finit maintenant sa course en rouge, et
       * l'on voit exactement quelle longueur on n'a pas tenue.
       */
      e.ratees.add(tenue.indice);
    }
    e.eclats.push({ voie, quand: brut, qualite: verdict === VERDICT.TENUE ? 0.9 : 0 });
    setCompte(e.compte);
    setAnnonce({ texte: libelleDe(verdict), voie, cle: performance.now() });
  }, [calibration]);

  // ─── Montage : le son, puis la boucle de dessin ────────────────────────────
  useEffect(() => {
    const AudioCtor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor === undefined) {
      setPanne('Ce navigateur ne sait pas produire de son.');
      return undefined;
    }

    const ctx = new AudioCtor();
    const meneur = meneurDe(ctx, epreuve, difficulte);
    meneur.reglerVolume(volume);

    const e = etat.current;
    e.meneur = meneur;
    e.notes = [];
    e.jugees = new Set();
    e.ratees = new Set();
    e.curseur = 0;
    e.compte = COMPTE_NEUF;
    e.eclats = [];
    e.cicatrices = [];
    e.derniereManque = null;
    e.ondePrecedente = null;
    e.ondeAvantPrecedente = null;
    e.tenues = [null, null, null, null];
    e.fini = false;
    e.onde = new Uint8Array(meneur.analyseur().frequencyBinCount);

    let vivant = true;
    let image = 0;

    void meneur.preparer()
      .then(async (notes) => {
        e.notes = notes;
        await ctx.resume();
      })
      .then(() => {
        if (!vivant) return;
        // Une demi-seconde avant le premier son : le temps que le contexte
        // démarre pour de bon, et que l'œil trouve la ligne de frappe.
        meneur.demarrer(ctx.currentTime + 0.5);
        setEtape('pret');
      })
      .catch((erreur: unknown) => {
        if (vivant) setPanne(erreur instanceof Error ? erreur.message : 'musique introuvable');
      });

    const duree = dureeDe(epreuve);
    const parMesure = mesureDe(epreuve);

    const boucle = () => {
      image = requestAnimationFrame(boucle);
      const canvas = canvasRef.current;
      if (canvas === null) return;

      const position = meneur.position();

      // Les notes dont la fenêtre s'est refermée sont perdues, et il faut le
      // dire au moment où cela devient vrai.
      const instantJuge = corriger(position, calibration);
      const perdues = echues(e.notes, e.jugees, instantJuge);
      if (perdues.length > 0) {
        const serieAvant = e.compte.serie;
        // La dernière perdue donne la colonne : plusieurs notes peuvent échoir
        // dans la même image, et une seule annonce sort — celle qu'on vient de
        // manquer en dernier est celle que l'œil cherchera.
        let derniere = 0;
        for (const i of perdues) {
          e.jugees.add(i);
          e.ratees.add(i);
          e.compte = compter(e.compte, VERDICT.MANQUEE);
          const note = e.notes[i];
          if (note !== undefined) {
            derniere = note.voie;
            e.eclats.push({ voie: note.voie, quand: position, qualite: 0 });
            e.cicatrices.push({ voie: note.voie, quand: position });
          }
        }
        e.derniereManque = position;
        sonnerLaCassure(serieAvant, e.compte.serie);
        meneur.rater();
        setCompte(e.compte);
        setAnnonce({ texte: 'RATÉ', voie: derniere, cle: performance.now() });
      }

      /*
       * Le curseur avance sur la **fin** et non sur la tête : une tenue de deux
       * secondes disparaîtrait de l'écran pendant qu'on la tient encore.
       *
       * Le délai est passé d'une demi-seconde à neuf dixièmes pour laisser aux
       * notes manquées le temps de sortir par le bas. Avec un défilement réglé
       * au maximum, une demi-seconde après la ligne de frappe ne suffit pas à
       * franchir les dix-huit derniers pour cent de l'écran, et la note
       * s'effaçait juste avant le bord — ce qui se voit, et ressemble à un bogue
       * plutôt qu'à une sortie.
       */
      while (e.curseur < e.notes.length
        && (e.notes[e.curseur] as { fin: number }).fin < position - 0.9) {
        e.curseur += 1;
      }
      e.eclats = e.eclats.filter((x) => position - x.quand < 0.4);
      e.cicatrices = e.cicatrices.filter((x) => position - x.quand < 2);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const largeur = canvas.clientWidth;
      const hauteur = canvas.clientHeight;
      if (canvas.width !== Math.round(largeur * dpr)) {
        canvas.width = Math.round(largeur * dpr);
        canvas.height = Math.round(hauteur * dpr);
      }
      const c2d = canvas.getContext('2d');
      if (c2d === null) return;
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);

      /*
       * Les tampons glissent avant la relecture : le tracé courant devient le
       * précédent, et l'avant-précédent est réutilisé pour recevoir la nouvelle
       * image. Trois tampons tournent en rond — aucune allocation par image,
       * ce qui compte à soixante images par seconde.
       */
      if (e.onde !== null) {
        const recyclé = e.ondeAvantPrecedente;
        e.ondeAvantPrecedente = e.ondePrecedente;
        e.ondePrecedente = e.onde;
        e.onde = recyclé ?? new Uint8Array(meneur.analyseur().frequencyBinCount);
        meneur.analyseur().getByteTimeDomainData(e.onde);
      }

      const tenues = new Set<number>();
      for (const t of e.tenues) if (t !== null) tenues.add(t.indice);

      setProgression(duree > 0 ? position / duree : 0);

      /*
       * Le décompte, calé sur la mesure du morceau.
       *
       * Il ne compte pas depuis le début du fichier mais depuis la **première
       * note jouable** : Veilleuse laisse huit secondes et demie d'écriture
       * avant elle, pendant lesquelles l'accompagnement joue déjà. Quatre
       * temps avant qu'on ait à poser les doigts, pas avant que le son
       * commence.
       */
      const premiere = e.notes[0]?.instant;
      if (premiere === undefined) {
        setBattement(BATTEMENTS);
      } else {
        const parTemps = parMesure / 4;
        const restant = premiere - position;
        setBattement(
          restant > 0 && restant <= BATTEMENTS * parTemps
            ? BATTEMENTS - Math.ceil(restant / parTemps)
            : BATTEMENTS,
        );
      }

      dessiner(c2d, {
        largeur, hauteur, couleur: couleurDe(epreuve), position,
        anticipation: e.anticipation,
        notes: e.notes, curseur: e.curseur, jugees: e.jugees, ratees: e.ratees,
        tenues,
        onde: e.onde,
        ondePrecedente: e.ondePrecedente,
        ondeAvantPrecedente: e.ondeAvantPrecedente,
        derniereManque: e.derniereManque,
        eclats: e.eclats, cicatrices: e.cicatrices, enfoncees: e.enfoncees,
        pulsation: position > 0 ? ((position % parMesure) / parMesure) : 0,
      });

      if (!e.fini && position > duree + QUEUE) {
        e.fini = true;
        meneur.arreter();

        // Les doigts encore posés au générique : sans cette boucle, une tenue
        // jamais relâchée n'entrait pas dans `jugees`, et le compte affiché
        // par l'écran de résultat était faux d'une unité par voie tenue.
        for (const { indice, verdict } of clorreLesTenues(e.tenues, position, jugerQueue)) {
          e.jugees.add(indice);
          // Pas de son ici : le morceau est fini, l'écran de résultat arrive,
          // et une chute qui sonne par-dessus le verdict serait du bruit.
          e.compte = compter(e.compte, verdict);
        }
        e.tenues = [null, null, null, null];

        onFini({
          compte: e.compte,
          precision: precisionDe(e.compte),
          rang: rangDe(precisionDe(e.compte)),
          ratees: [...e.ratees]
            .map((i) => e.notes[i]?.instant)
            .filter((t): t is number => t !== undefined)
            .sort((a, b) => a - b),
          duree,
        });
      }
    };
    image = requestAnimationFrame(boucle);

    return () => {
      vivant = false;
      cancelAnimationFrame(image);
      meneur.fermer();
      void ctx.close();
      e.meneur = null;
    };
    // `anticipation` n'est **pas** une dépendance : elle est lue dans la
    // référence à chaque image, et l'inscrire ici relancerait le morceau à
    // chaque cran de vitesse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epreuve, difficulte, calibration, volume, onFini]);

  /** Change la vitesse d'un cran, sans interrompre quoi que ce soit. */
  const changerVitesse = useCallback((pas: number) => {
    const courante = vitesseDe(etat.current.anticipation);
    const rang = VITESSES.reduce(
      (m, v, i) => (Math.abs(v - courante) < Math.abs((VITESSES[m] as number) - courante) ? i : m),
      0,
    );
    const suivant = Math.min(VITESSES.length - 1, Math.max(0, rang + pas));
    const a = anticipationDe(VITESSES[suivant] as number);
    etat.current.anticipation = a;
    setVue(a);
    onAnticipation(a);
  }, [onAnticipation]);

  // ─── Le clavier ────────────────────────────────────────────────────────────
  useEffect(() => {
    const TOUCHES: Readonly<Record<string, number>> = {
      d: 0, f: 1, j: 2, k: 3,
      ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
    };
    const bas = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { onQuitter(); return; }
      // La vitesse : les flèches servent déjà aux quatre voies, donc `-` et `+`.
      if (ev.key === '-' || ev.key === '[') { changerVitesse(-1); return; }
      if (ev.key === '+' || ev.key === '=' || ev.key === ']') { changerVitesse(1); return; }

      const voie = TOUCHES[ev.key];
      if (voie === undefined || ev.repeat) return;
      ev.preventDefault();
      etat.current.enfoncees[voie] = true;
      frapper(voie);
    };
    const haut = (ev: KeyboardEvent) => {
      const voie = TOUCHES[ev.key];
      if (voie === undefined) return;
      etat.current.enfoncees[voie] = false;
      relacher(voie);
    };
    window.addEventListener('keydown', bas);
    window.addEventListener('keyup', haut);
    return () => {
      window.removeEventListener('keydown', bas);
      window.removeEventListener('keyup', haut);
    };
  }, [frapper, relacher, onQuitter, changerVitesse]);

  return (
    <div className="jeu">
      <Bandeau
        titre={titreDe(epreuve)} sousTitre={sousTitreDe(epreuve)}
        progression={progression}
        onQuitter={onQuitter}
      />

      <div className="jeu__scene">
        <canvas ref={canvasRef} className="jeu__toile" />

        {/* Le score en bas à gauche, la vitesse en bas à droite : ils étaient
            sur la même ligne que la sortie et le titre, et à 390 px tout se
            touchait. Aux coins, ils ne croisent ni le pouce ni la piste. */}
        <Points compte={compte} />

        <Serie compte={compte} />

        <span className="jeu__vitesse jeu__vitesse--flottante">
          <button
            type="button" className="jeu__cran"
            onClick={() => changerVitesse(-1)} aria-label="Ralentir le défilement"
          >
            −
          </button>
          <output className="mono">×{vitesseDe(vue).toFixed(2).replace(/0$/, '')}</output>
          <button
            type="button" className="jeu__cran"
            onClick={() => changerVitesse(1)} aria-label="Accélérer le défilement"
          >
            +
          </button>
        </span>
        {annonce !== null && (
          <Annonce texte={annonce.texte} voie={annonce.voie} cle={annonce.cle} />
        )}
        {panne === null && etape === 'pret' && (
          <Decompte battement={battement} total={BATTEMENTS} />
        )}
        {panne !== null && <p className="jeu__attente jeu__attente--panne">{panne}</p>}
        {panne === null && etape === 'chargement' && (
          <p className="jeu__attente">on accorde…</p>
        )}
        <Voies
          onFrappe={frapper}
          onRelache={relacher}
          onEnfonce={(voie, oui) => { etat.current.enfoncees[voie] = oui; }}
          couleur={couleurDe(epreuve)}
        />
      </div>
    </div>
  );
}
