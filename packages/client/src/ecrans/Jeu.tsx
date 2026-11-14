/**
 * L'écran de jeu : la cabine du carillonneur.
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
 * Le dessin, lui, lit l'heure audio **lissée** (`lib/horloge.ts`) : l'heure
 * brute avance par paquets de 10,7 ms, ce qui faisait sautiller les
 * languettes à grande vitesse. Le lissage ne touche jamais au jugement.
 *
 * ─── LE RETOUR PART DU GESTIONNAIRE, PAS DE REACT ───────────────────────────
 *
 * La touche s'enfonce, le verdict s'écrit sur son couloir, la cloche balance,
 * la série et le score changent — tout cela dans le gestionnaire de touche
 * lui-même, par `clocher/retour.ts`. Le navigateur peint le geste à l'image
 * suivante. React ne rend cet écran qu'au montage, au décompte et quand la
 * vitesse change : plus jamais à chaque note, ni à chaque image.
 *
 * ─── LE MENEUR CACHE LA SORTE DU MORCEAU ────────────────────────────────────
 *
 * Cet écran ne sait pas s'il joue une partition synthétisée ou un fichier : il
 * demande une position, annonce les frappes et les ratés, et le meneur décide
 * de ce que cela produit — une note qui sonne, ou une musique qui recule.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import {
  COMPTE_NEUF, VERDICT, VITESSES, anticipationDe, compter, corriger, echues, juger, jugerQueue,
  vitesseDe,
  precisionDe, rangDe, suivreLaSortie, viser,
  type Calibration, type Compte, type Difficulte, type NoteDeVoie, type Rang,
} from '@rythmotom/engine';
import { BoutonSon } from '@tombp/arcade';

import { serieCassee } from '../audio/bruitages.js';
import { Decompte } from '../composants/Decompte.js';
import { Voies } from '../composants/Voies.js';
import { Cadran } from '../clocher/Cadran.js';
import { couchantDe, creerRetour, type Retour } from '../clocher/retour.js';
import { Cloches, Decor, Scene, densite, preparer, useGeometrie } from '../clocher/Scene.js';
import {
  dureeDe, meneurDe, mesureDe, sousTitreDe, titreDe,
  type Epreuve, type Meneur,
} from '../lib/epreuve.js';
import { creerHorlogeLissee } from '../lib/horloge.js';
import { useQualite } from '../lib/qualite/index.js';
import {
  affaissementDe, creerSprites, dessiner, intensiteRespirationDe, type Cicatrice, type Sprites,
} from '../rendu/piste.js';
import { attente, clorreLesTenues, tenuesHorsCompte, voieDe } from './Jeu.logique.js';

/** Combien de temps on laisse tourner après la dernière note. */
const QUEUE = 1.6;

/** Les temps du décompte d'entrée. Quatre : une mesure, celle du morceau. */
const BATTEMENTS = 4;

/** En dessous, il n'y avait pas de série à casser. */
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
  /** Les instants, en secondes, des notes manquées ou lâchées : la frise de fin. */
  readonly ratees: readonly number[];
  /** La durée du morceau, pour situer les ratés dessus. */
  readonly duree: number;
}

interface Props {
  readonly epreuve: Epreuve;
  readonly difficulte: Difficulte;
  readonly calibration: Calibration;
  readonly anticipation: number;
  /** Le réglage « image », en millisecondes : l'avance donnée au seul dessin. */
  readonly image?: number;
  readonly volume: number;
  readonly onFini: (r: Resultat) => void;
  readonly onQuitter: () => void;
  /** Remonte la vitesse réglée en cours de partie, pour la retenir. */
  readonly onAnticipation: (a: number) => void;
  /** La sortie audio a changé depuis le réglage : le réglage ajusté, à retenir. */
  readonly onCalibration?: (c: Calibration) => void;
}

const quatre = <T,>(): (T | null)[] => [null, null, null, null];

export function Jeu({
  epreuve, difficulte, calibration: calibrationRangee, anticipation, image = 0, volume, onFini, onQuitter,
  onAnticipation, onCalibration,
}: Props) {
  /*
   * Le réglage en vigueur : celui qu'on a rangé, ajusté au montage si la
   * sortie audio a bougé depuis (un casque branché, des enceintes). Lu par
   * référence : l'ajuster ne relance pas le morceau.
   */
  const calibrationRef = useRef(calibrationRangee);
  const [avis, setAvis] = useState<string | null>(null);
  /**
   * La partie est suspendue : par l'onglet caché, par Échap, ou elle reprend
   * (le chiffre du décompte). `null` : on joue.
   */
  const [pause, setPause] = useState<'onglet' | 'echap' | '3' | '2' | '1' | null>(null);
  const g = useGeometrie();
  const { palier } = useQualite();

  /*
   * La vitesse se règle **en jouant** : c'est le seul moment où l'on sait si
   * elle convient. La valeur vit dans un état (l'affichage) *et* dans la
   * référence lue par la boucle (le défilement), pour ne pas relancer l'audio.
   */
  const [vue, setVue] = useState(anticipation);
  const [etape, setEtape] = useState<'chargement' | 'pret'>('chargement');
  /** Le battement du décompte : 0 à 3 pendant l'entrée, 4 dès qu'on joue. */
  const [battement, setBattement] = useState(BATTEMENTS);
  const [panne, setPanne] = useState<string | null>(null);

  // ─── Ce que le retour et la boucle touchent sans passer par React ─────────
  const notesRef = useRef<HTMLCanvasElement>(null);
  const eclatsRef = useRef<HTMLCanvasElement>(null);
  const raisRef = useRef<HTMLCanvasElement | null>(null);
  const lueurRef = useRef<HTMLDivElement>(null);
  const pigeonsRef = useRef<HTMLDivElement>(null);
  const salveRef = useRef<HTMLParagraphElement>(null);
  const serieRef = useRef<HTMLDivElement>(null);
  const serieNombreRef = useRef<HTMLElement>(null);
  const serieMultRef = useRef<HTMLElement>(null);
  const scoreRef = useRef<HTMLElement>(null);
  const poulsRef = useRef<HTMLDivElement>(null);
  const couchantRef = useRef<HTMLDivElement>(null);
  const aiguilleRef = useRef<SVGGElement>(null);
  const avanceRef = useRef<SVGPathElement>(null);
  const clochesRef = useRef<(HTMLElement | null)[]>(quatre());
  const touchesRef = useRef<(HTMLElement | null)[]>(quatre());
  const verdictsRef = useRef<(HTMLElement | null)[]>(quatre());
  const flashsRef = useRef<(HTMLElement | null)[]>(quatre());
  const anneauxRef = useRef<(HTMLElement | null)[]>(quatre());

  const retourRef = useRef<Retour | null>(null);
  const dessinRef = useRef<{ sprites: Sprites; resolution: number } | null>(null);
  const geoRef = useRef(g);
  geoRef.current = g;

  const etat = useRef({
    anticipation,
    /** Le réglage « image », en secondes. */
    image: image / 1000,
    meneur: null as Meneur | null,
    notes: [] as readonly NoteDeVoie[],
    jugees: new Set<number>(),
    /*
     * Les notes manquées, distinctes de celles qu'on a frappées : une note
     * touchée disparaît, une note **manquée** continue sa course et sort par
     * le bas — on voit ce qu'on a laissé passer.
     */
    ratees: new Set<number>(),
    curseur: 0,
    compte: COMPTE_NEUF,
    /** Les marques vert-de-gris que les notes manquées laissent sur leur guide. */
    cicatrices: [] as Cicatrice[],
    /** L'instant de la dernière manque : la lumière baisse un tiers de seconde. */
    derniereManque: null as number | null,
    enfoncees: [false, false, false, false],
    tenues: [null, null, null, null] as (EnCours | null)[],
    onde: null as Uint8Array<ArrayBuffer> | null,
    /** Onglet caché : le son est suspendu, les frappes ne comptent pas. */
    suspendu: false,
    ctx: null as AudioContext | null,
    lumiere: 1,
    fini: false,
  });

  // La boucle lit cette référence à chaque image ; l'état sert à l'affichage.
  etat.current.anticipation = vue;
  etat.current.image = image / 1000;

  // ─── Le retour et les sprites suivent la taille de l'écran ────────────────
  const d = densite(palier);
  useLayoutEffect(() => {
    const resolution = g.echelle * d;
    dessinRef.current = { sprites: creerSprites(g.k, resolution), resolution };
    retourRef.current = creerRetour({
      touches: touchesRef.current, verdicts: verdictsRef.current, flashs: flashsRef.current,
      anneaux: anneauxRef.current, cloches: clochesRef.current,
      serie: serieRef.current, serieNombre: serieNombreRef.current, serieMult: serieMultRef.current,
      score: scoreRef.current, salveTexte: salveRef.current, lueur: lueurRef.current,
      pigeons: pigeonsRef.current, eclats: eclatsRef.current,
    }, g, resolution);
    retourRef.current.compte(etat.current.compte, etat.current.compte);
  }, [g, d]);

  /** Applique un verdict au compte, et le montre tout de suite. */
  const compterEtMontrer = (voie: number, verdict: (typeof VERDICT)[keyof typeof VERDICT], ecart?: number) => {
    const e = etat.current;
    const avant = e.compte;
    e.compte = compter(avant, verdict);
    sonnerLaCassure(avant.serie, e.compte.serie);
    const r = retourRef.current;
    r?.verdict(voie, verdict, ecart);
    r?.compte(e.compte, avant);
  };

  const frapper = useCallback((voie: number, quand?: number) => {
    const e = etat.current;
    const meneur = e.meneur;
    if (meneur === null || e.fini || e.suspendu) return;

    const brut = meneur.position() - attente(quand);
    if (brut < 0) return; // le morceau n'a pas commencé
    const instant = corriger(brut, calibrationRef.current);
    const cible = viser(e.notes, e.jugees, voie, instant);

    if (cible === null) {
      compterEtMontrer(voie, VERDICT.DANS_LE_VIDE);
      return;
    }

    const note = e.notes[cible];
    if (note === undefined) return;

    const ecart = note.instant - instant;
    const verdict = juger(ecart);
    e.jugees.add(cible);
    const voix = meneur.frapper(note);
    if (note.tenue) e.tenues[voie] = { indice: cible, fin: note.fin, voix };
    compterEtMontrer(voie, verdict, ecart);
    // La corde se tend : posé après le verdict, pour que la pente l'emporte
    // sur le balancement de la frappe.
    if (note.tenue) retourRef.current?.tendre(voie, true);

    // Huit millisecondes : assez pour sentir que le geste a été pris.
    navigator.vibrate?.(8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Le doigt se lève : s'il tenait une note, c'est ici qu'on juge la queue. */
  const relacher = useCallback((voie: number, quand?: number) => {
    const e = etat.current;
    const tenue = e.tenues[voie];
    // En pause, plus aucune tenue n'est en cours (voir `suspendre`) : un doigt
    // qui se lève pendant le décompte ne juge rien.
    if (tenue === undefined || tenue === null || e.meneur === null || e.suspendu) return;
    e.tenues[voie] = null;
    retourRef.current?.tendre(voie, false);

    const brut = e.meneur.position() - attente(quand);
    tenue.voix?.relacher(e.meneur.maintenant());

    const verdict = jugerQueue(tenue.fin, corriger(brut, calibrationRef.current));
    if (verdict === VERDICT.LACHEE) {
      e.meneur.rater();
      // Lâchée trop tôt, la corde finit sa course en vert-de-gris : on voit la
      // longueur exacte qu'on n'a pas tenue.
      e.ratees.add(tenue.indice);
    }
    compterEtMontrer(voie, verdict);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enfoncer = useCallback((voie: number, oui: boolean) => {
    etat.current.enfoncees[voie] = oui;
    retourRef.current?.enfoncer(voie, oui);
  }, []);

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
    const horloge = creerHorlogeLissee(ctx);
    meneur.reglerVolume(volume);
    calibrationRef.current = calibrationRangee;

    const e = etat.current;
    e.meneur = meneur;
    e.ctx = ctx;
    e.suspendu = false;
    e.notes = [];
    e.jugees = new Set();
    e.ratees = new Set();
    e.curseur = 0;
    e.compte = COMPTE_NEUF;
    e.cicatrices = [];
    e.derniereManque = null;
    e.tenues = [null, null, null, null];
    e.fini = false;
    e.onde = new Uint8Array(meneur.analyseur().fftSize);
    retourRef.current?.compte(COMPTE_NEUF, COMPTE_NEUF);

    /*
     * Le banc d'essai : avec `?banc` dans l'adresse, la position et les notes
     * sont lisibles depuis la console. C'est ce qui permet à un automate de
     * jouer une partie juste pour mesurer le rendu et capturer la fin parfaite ;
     * sans le paramètre, rien n'est exposé.
     */
    const banc = new URLSearchParams(window.location.search).has('banc')
      ? {
        position: () => meneur.position(),
        notes: () => e.notes,
        corriger: (t: number) => corriger(t, calibrationRef.current),
        compte: () => e.compte,
        /** Les dernières images : heure de l'écran, position brute et dessinée, px/s. */
        images: [] as { t: number; brute: number; dessin: number; sortie: number; pxs: number }[],
      }
      : null;
    if (banc !== null) (window as unknown as { __banc?: unknown }).__banc = banc;

    let vivant = true;
    let image = 0;
    let avant: number | null = null;
    let angle = -1;
    let dernierTemps = -1;
    /** La latence de sortie, suivie en douceur (voir la boucle). */
    let sortie: number | null = null;

    void meneur.preparer()
      .then(async (notes) => {
        e.notes = notes;
        await ctx.resume();
        // Onglet caché pendant le chargement : la pause tient.
        if (e.suspendu) await ctx.suspend();
      })
      .then(() => {
        if (!vivant) return;
        // La sortie a-t-elle changé depuis le réglage ? On rattrape l'écart.
        const suivi = suivreLaSortie(calibrationRangee, ctx.outputLatency || ctx.baseLatency || undefined);
        calibrationRef.current = suivi.calibration;
        if (suivi.ajout !== 0) {
          const ms = Math.round(suivi.ajout * 1000);
          setAvis(suivi.borne
            ? `Sortie audio changée : réglage ajusté de ${ms > 0 ? '+' : ''}${ms} ms, et ce n’est peut-être pas assez. Remettez l’horloge à l’heure après la partie.`
            : `Sortie audio changée : réglage ajusté de ${ms > 0 ? '+' : ''}${ms} ms.`);
          onCalibration?.(suivi.calibration);
        }
        // Une demi-seconde avant le premier son : le temps que le contexte
        // démarre pour de bon, et que l'œil trouve la traverse.
        meneur.demarrer(ctx.currentTime + 0.5);
        setEtape('pret');
      })
      .catch((erreur: unknown) => {
        if (vivant) setPanne(erreur instanceof Error ? erreur.message : 'musique introuvable');
      });

    const duree = dureeDe(epreuve);
    const parMesure = mesureDe(epreuve);

    const boucle = (t: number) => {
      image = requestAnimationFrame(boucle);
      const dt = avant === null ? 0 : Math.min(0.1, (t - avant) / 1000);
      avant = t;
      const geo = geoRef.current;
      const dessin = dessinRef.current;
      const canvas = notesRef.current;
      if (canvas === null || dessin === null) return;

      const position = meneur.position();
      /*
       * La position **dessinée** : l'heure lissée plutôt que les paquets de
       * `currentTime`, moins la latence de sortie (les languettes passent la
       * traverse quand le son sort du casque), plus le réglage « image ».
       */
      /*
       * La latence de sortie bouge d'une lecture à l'autre (de quelques
       * millisecondes) : prise brute, elle ferait sauter les languettes. On
       * la suit doucement, sauf au premier relevé ou pour un vrai changement
       * de sortie (un casque branché), où l'on saute.
       */
      const sortieLue = Math.min(0.5, Math.max(0, ctx.outputLatency || 0));
      sortie = sortie === null || Math.abs(sortieLue - sortie) > 0.03
        ? sortieLue
        : sortie + (sortieLue - sortie) * 0.02;
      const dessinee = position + (horloge.lire(t) - ctx.currentTime) - sortie + e.image;

      // Les notes dont la fenêtre s'est refermée sont perdues, et il faut le
      // dire au moment où cela devient vrai.
      const instantJuge = corriger(position, calibrationRef.current);
      const perdues = echues(e.notes, e.jugees, instantJuge);
      if (perdues.length > 0) {
        for (const i of perdues) {
          e.jugees.add(i);
          e.ratees.add(i);
          const note = e.notes[i];
          if (note !== undefined) {
            e.cicatrices.push({ voie: note.voie, quand: dessinee });
            compterEtMontrer(note.voie, VERDICT.MANQUEE);
          }
        }
        e.derniereManque = position;
        meneur.rater();
      }

      /*
       * Le curseur avance sur la **fin** et non sur la tête : une tenue de deux
       * secondes disparaîtrait pendant qu'on la tient encore. Le délai laisse
       * aux notes manquées le temps de sortir par le bas.
       */
      while (e.curseur < e.notes.length
        && (e.notes[e.curseur] as { fin: number }).fin < position - 0.9) {
        e.curseur += 1;
      }
      e.cicatrices = e.cicatrices.filter((x) => position - x.quand < 2);

      const tenues = new Set<number>();
      for (const tn of e.tenues) if (tn !== null) tenues.add(tn.indice);

      if (banc !== null && position > 0) {
        if (banc.images.length > 4000) banc.images.splice(0, 1000);
        banc.images.push({
          t, brute: position - sortieLue, dessin: dessinee, sortie: sortieLue,
          pxs: ((geo.ligne - geo.haut) * geo.echelle) / e.anticipation,
        });
      }
      const x0 = (geo.voies[0] as number) - geo.largeurVoie / 2;
      const largeur = geo.largeurVoie * 4;
      const c2d = preparer(canvas, largeur, geo.hauteur, dessin.resolution);
      if (c2d === null) return;
      dessiner(c2d, {
        g: geo, x0, position: dessinee, anticipation: e.anticipation,
        notes: e.notes, curseur: e.curseur, jugees: e.jugees, ratees: e.ratees,
        tenues, cicatrices: e.cicatrices, sprites: dessin.sprites,
        reduit: document.documentElement.dataset.mouvement === 'reduit',
      }, largeur);

      retourRef.current?.image(dt);

      // ─── Ce qui vit autour : opacités et rotations, rien qui se repeigne ──
      const racine = document.documentElement;
      const vivace = racine.dataset.palier !== 'bas' && racine.dataset.mouvement !== 'reduit';
      if (position > 0) {
        const pulsation = (position % parMesure) / parMesure;
        const souffle = (intensiteRespirationDe(pulsation) - 0.3) / 0.7;
        if (poulsRef.current !== null) poulsRef.current.style.opacity = souffle.toFixed(2);
      }
      /*
       * La lumière des abat-sons suit ce qui sonne vraiment.
       *
       * C'est l'ancien oscilloscope, en lumière : quand vous jouez, le soleil
       * entre plein ; quand vous ratez, il baisse un tiers de seconde. On lit
       * l'énergie de la sortie réelle sur l'analyseur — il existe déjà.
       */
      const rais = raisRef.current;
      if (rais !== null) {
        let cible = 1;
        if (vivace && e.onde !== null) {
          meneur.analyseur().getByteTimeDomainData(e.onde);
          let somme = 0;
          for (let i = 0; i < e.onde.length; i += 4) {
            const v = ((e.onde[i] as number) - 128) / 128;
            somme += v * v;
          }
          const rms = Math.sqrt(somme / (e.onde.length / 4));
          cible = 0.62 + 0.38 * Math.min(1, rms * 5);
        }
        cible *= 0.35 + 0.65 * affaissementDe(e.derniereManque, position);
        e.lumiere += (cible - e.lumiere) * Math.min(1, dt * 10);
        const o = e.lumiere.toFixed(2);
        if (rais.style.opacity !== o) rais.style.opacity = o;
      }
      // Le soleil descend au fil du morceau : la lumière tourne au couchant.
      const soir = couchantRef.current;
      if (soir !== null) {
        const o = couchantDe(position, duree).toFixed(3);
        if (soir.style.opacity !== o) soir.style.opacity = o;
      }
      // L'horloge du clocher dit où l'on en est.
      const part = duree > 0 ? Math.max(0, Math.min(1, position / duree)) : 0;
      const a = Math.round(part * 720) / 2;
      if (a !== angle) {
        angle = a;
        aiguilleRef.current?.setAttribute('transform', `rotate(${a} 100 100)`);
        const rad = (a * Math.PI) / 180;
        avanceRef.current?.setAttribute('d', a <= 0 ? '' : `M100 100 L100 12 A88 88 0 ${a > 180 ? 1 : 0} 1 ${(100 + Math.sin(rad) * 88).toFixed(2)} ${(100 - Math.cos(rad) * 88).toFixed(2)} Z`);
      }

      /*
       * Le décompte, calé sur la mesure du morceau, depuis la **première note
       * jouable** : quatre temps avant qu'on ait à poser les doigts. React ne
       * rend que quand le chiffre change.
       */
      const premiere = e.notes[0]?.instant;
      let temps = BATTEMENTS;
      if (premiere !== undefined) {
        const parTemps = parMesure / 4;
        const restant = premiere - position;
        if (restant > 0 && restant <= BATTEMENTS * parTemps) temps = BATTEMENTS - Math.ceil(restant / parTemps);
      }
      // React n'est appelé que quand le chiffre change, jamais à chaque image.
      if (temps !== dernierTemps) {
        dernierTemps = temps;
        setBattement(temps);
      }

      if (!e.fini && position > duree + QUEUE) {
        e.fini = true;
        meneur.arreter();

        // Les doigts encore posés au générique comptent : sans cette boucle,
        // une tenue jamais relâchée faussait le compte d'une unité par voie.
        for (const { indice, verdict } of clorreLesTenues(e.tenues, position, jugerQueue)) {
          e.jugees.add(indice);
          e.compte = compter(e.compte, verdict);
        }
        e.tenues = [null, null, null, null];

        onFini({
          compte: e.compte,
          precision: precisionDe(e.compte),
          rang: rangDe(precisionDe(e.compte)),
          ratees: [...e.ratees]
            .map((i) => e.notes[i]?.instant)
            .filter((x): x is number => x !== undefined)
            .sort((p, q) => p - q),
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
    // référence à chaque image, et l'inscrire ici relancerait le morceau.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epreuve, difficulte, calibrationRangee, volume, onFini]);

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

  // ─── La pause : l'onglet caché, ou Échap ──────────────────────────────────
  /*
   * Le temps du jeu est celui du son : suspendre le contexte audio arrête
   * tout, la musique, les languettes et le jugement. On reprend après trois
   * temps, pour qu'on ait retrouvé ses doigts.
   *
   * Une corde tenue au moment de la pause **sort du compte** : sa frappe
   * reste jugée, mais sa queue n'est ni tenue ni lâchée. Pendant que l'onglet
   * est caché, le navigateur ne dit plus rien du clavier ; au retour, on ne
   * sait pas si le doigt est resté posé. Toute réponse serait une
   * supposition, et la seule qui ne punisse ni n'avantage personne est de ne
   * pas juger.
   */
  const minuteursRef = useRef<number[]>([]);
  const effacerMinuteurs = () => {
    minuteursRef.current.forEach((m) => window.clearTimeout(m));
    minuteursRef.current = [];
  };

  const suspendre = useCallback((raison: 'onglet' | 'echap') => {
    const e = etat.current;
    const ctx = e.ctx;
    if (ctx === null || e.meneur === null || e.fini) return;
    effacerMinuteurs();
    if (!e.suspendu) {
      e.suspendu = true;
      void ctx.suspend();
      for (const { voix } of tenuesHorsCompte(e.tenues)) voix?.relacher(ctx.currentTime);
      e.tenues = [null, null, null, null];
      for (let v = 0; v < 4; v += 1) {
        retourRef.current?.tendre(v, false);
        if (e.enfoncees[v]) enfoncer(v, false);
      }
    }
    setPause(raison);
  }, [enfoncer]);

  const reprendre = useCallback(() => {
    const e = etat.current;
    const ctx = e.ctx;
    if (ctx === null || !e.suspendu || e.fini) return;
    effacerMinuteurs();
    (['3', '2', '1'] as const).forEach((n, i) => {
      minuteursRef.current.push(window.setTimeout(() => setPause(n), i * 650));
    });
    minuteursRef.current.push(window.setTimeout(() => {
      e.suspendu = false;
      void ctx.resume();
      setPause(null);
    }, 3 * 650));
  }, []);

  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  const etapeRef = useRef(etape);
  etapeRef.current = etape;

  useEffect(() => {
    const surVisibilite = () => {
      if (document.hidden) { suspendre('onglet'); return; }
      // Revenu à l'onglet : on reprend tout seul, sauf si l'on avait mis en
      // pause soi-même avant de partir.
      if (pauseRef.current === 'onglet') reprendre();
    };
    document.addEventListener('visibilitychange', surVisibilite);
    return () => {
      effacerMinuteurs();
      document.removeEventListener('visibilitychange', surVisibilite);
    };
  }, [suspendre, reprendre]);

  // L'avis d'une sortie changée s'efface tout seul.
  useEffect(() => {
    if (avis === null) return undefined;
    const m = window.setTimeout(() => setAvis(null), 6000);
    return () => window.clearTimeout(m);
  }, [avis]);

  // ─── Le clavier ────────────────────────────────────────────────────────────
  useEffect(() => {
    const bas = (ev: KeyboardEvent) => {
      const e = etat.current;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        // Échap ne quitte plus d'un coup : il ouvre la pause, qui propose de
        // quitter. Avant que la cloche ne sonne, il n'y a rien à suspendre.
        if (e.ctx === null || e.ctx.state === 'closed' || e.fini || etapeRef.current !== 'pret') {
          onQuitter();
          return;
        }
        if (pauseRef.current === null) suspendre('echap');
        else if (pauseRef.current === 'echap' || pauseRef.current === 'onglet') reprendre();
        else suspendre('echap'); // pendant le décompte : on revient à la pause
        return;
      }
      if (pauseRef.current === 'echap' || pauseRef.current === 'onglet') {
        if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); reprendre(); return; }
        if (ev.key === 'q' || ev.key === 'Q') { ev.preventDefault(); onQuitter(); return; }
        return;
      }
      // La vitesse : les flèches servent déjà aux quatre voies, donc `-` et `+`.
      if (ev.key === '-' || ev.key === '[') { changerVitesse(-1); return; }
      if (ev.key === '+' || ev.key === '=' || ev.key === ']') { changerVitesse(1); return; }

      const voie = voieDe(ev);
      if (voie === undefined || ev.repeat) return;
      ev.preventDefault();
      // La touche s'enfonce avant même le jugement : c'est ce que l'œil
      // attend en premier.
      enfoncer(voie, true);
      frapper(voie, ev.timeStamp);
    };
    const haut = (ev: KeyboardEvent) => {
      const voie = voieDe(ev);
      if (voie === undefined) return;
      enfoncer(voie, false);
      relacher(voie, ev.timeStamp);
    };
    window.addEventListener('keydown', bas);
    window.addEventListener('keyup', haut);
    return () => {
      window.removeEventListener('keydown', bas);
      window.removeEventListener('keyup', haut);
    };
  }, [frapper, relacher, enfoncer, onQuitter, changerVitesse, suspendre, reprendre]);

  const x0 = (g.voies[0] as number) - g.largeurVoie / 2;
  const k = g.k;
  const portrait = g.mode === 'portrait';

  return (
    <div className="jeu">
      <Scene g={g}>
        <Decor g={g} sorte="piste" raisRef={raisRef} />
        {/* Le couchant : un voile chaud qui monte avec le morceau, sous les cloches. */}
        <div
          className="couchant" ref={couchantRef} aria-hidden="true"
          style={{ ['--x' as string]: `${g.planche.x}px`, ['--l' as string]: `${g.planche.l}px` }}
        />
        {/* La lueur de la salve : tout le décor, sauf la planche des couloirs. */}
        <div
          className="lueur" ref={lueurRef} aria-hidden="true"
          style={{
            ['--x' as string]: `${g.planche.x}px`,
            ['--l' as string]: `${g.planche.l}px`,
          }}
        />
        <Cloches g={g} clochesRef={clochesRef} />
        <div className="flashs" aria-hidden="true">
          {g.voies.map((x, i) => (
            <div
              key={i} className="flash" ref={(el) => { flashsRef.current[i] = el; }}
              style={{ left: x - 75 * k, width: 150 * k, top: g.haut + 40, height: g.ligne - g.haut - 14 }}
            />
          ))}
        </div>
        <div
          className="pouls" ref={poulsRef} aria-hidden="true"
          style={{
            left: (g.voies[0] as number) - 74 * k, width: (g.voies[3] as number) - (g.voies[0] as number) + 148 * k,
            top: g.ligne - 26 * k, height: 52 * k, borderRadius: 26 * k,
          }}
        />
        {/* Les effets de frappe passent sous les languettes, jamais devant. */}
        <canvas
          ref={eclatsRef} className="eclats" aria-hidden="true"
          style={{ left: g.planche.x - 120, top: g.ligne - 420, width: g.planche.l + 240, height: 520 }}
        />
        <div className="anneaux" aria-hidden="true">
          {g.voies.map((x, i) => (
            <div
              key={i} className="anneau" ref={(el) => { anneauxRef.current[i] = el; }}
              style={{ left: x - 75 * k, top: g.ligne - 75 * k, width: 150 * k, height: 150 * k }}
            />
          ))}
        </div>
        <canvas
          ref={notesRef} className="notes" aria-hidden="true"
          style={{ left: x0, width: g.largeurVoie * 4, height: g.hauteur }}
        />
        <div className="touches" aria-hidden="true">
          {g.voies.map((x, i) => (
            <div
              key={i} className="touche" ref={(el) => { touchesRef.current[i] = el; }}
              style={{
                left: x - g.touche.taille / 2, top: g.touche.y,
                width: g.touche.taille, height: g.touche.taille, fontSize: 50 * (g.touche.taille / 118),
              }}
            >
              {portrait ? '' : ['D', 'F', 'J', 'K'][i]}
            </div>
          ))}
        </div>
        <div className="verdicts" aria-hidden="true">
          {g.voies.map((x, i) => (
            <p
              key={i} className="verdict" ref={(el) => { verdictsRef.current[i] = el; }}
              style={{ left: x - 90 * k, width: 180 * k, top: g.ligne + 33 * k, fontSize: 36 * k }}
            />
          ))}
        </div>

        <div
          className="serie serie--vide" ref={serieRef}
          style={{ left: g.serie.x, top: g.serie.y, width: g.serie.l }}
        >
          <b className="serie__nombre" ref={serieNombreRef}>0</b>
          <span className="serie__mot">coups d’affilée</span>
          <i className="serie__mult" ref={serieMultRef}>×1</i>
        </div>

        <div className="hud" style={{ left: g.droite.x, top: g.droite.y, width: g.droite.l }}>
          <Cadran aiguilleRef={aiguilleRef} avanceRef={avanceRef} />
          <div className="hud__texte">
            <p className="hud__titre">{titreDe(epreuve)}</p>
            <p className="hud__sous">{sousTitreDe(epreuve)}</p>
            <p className="hud__score">
              <span>Score</span>
              <b ref={scoreRef} role="status" aria-live="polite">0</b>
            </p>
            <p className="hud__vitesse">
              <button type="button" onClick={() => changerVitesse(-1)} aria-label="Ralentir le défilement">−</button>
              <output>×{vitesseDe(vue).toFixed(2).replace(/0$/, '').replace('.', ',')}</output>
              <button type="button" onClick={() => changerVitesse(1)} aria-label="Accélérer le défilement">+</button>
            </p>
          </div>
        </div>

        <div className="pigeons" ref={pigeonsRef} aria-hidden="true" />
        <p
          className="salve" ref={salveRef} aria-hidden="true"
          style={portrait
            ? { left: 40, top: g.serie.y + g.serie.h + 20, width: g.largeur - 80, textAlign: 'center' }
            : { left: g.ox + 40, top: g.oy + 250, width: 560 }}
        />

        <div
          className={`jeu__centre ${pause !== null ? 'jeu__centre--pause' : ''}`.trim()}
          style={{ left: x0, width: g.largeurVoie * 4, top: g.haut, height: g.ligne - g.haut - 140 * k }}
        >
          {panne === null && etape === 'pret' && <Decompte battement={battement} total={BATTEMENTS} />}
          {panne !== null && <p className="jeu__attente jeu__attente--panne">{panne}</p>}
          {panne === null && etape === 'chargement' && <p className="jeu__attente">On accorde les cloches…</p>}
          {pause !== null && (
            <div className="jeu__pause" role="dialog" aria-label="Pause">
              <p className="jeu__attente jeu__attente--pause" role="status">
                {pause === 'onglet' && 'La cloche attend votre retour'}
                {pause === 'echap' && 'La cloche se tait'}
                {pause !== 'onglet' && pause !== 'echap' && `La cloche reprend… ${pause}`}
              </p>
              {(pause === 'onglet' || pause === 'echap') && (
                <p className="jeu__pause-choix">
                  <button type="button" className="jeu__pause-bouton" onClick={reprendre} autoFocus>
                    Reprendre <kbd>Espace</kbd>
                  </button>
                  <button type="button" className="jeu__pause-bouton jeu__pause-bouton--quitter" onClick={onQuitter}>
                    Quitter <kbd>Q</kbd>
                  </button>
                </p>
              )}
            </div>
          )}
          {avis !== null && <p className="jeu__attente jeu__attente--avis" role="status">{avis}</p>}
        </div>

        <Voies
          onFrappe={frapper} onRelache={relacher} onEnfonce={enfoncer}
          style={{ left: x0, width: g.largeurVoie * 4, top: g.haut, height: g.hauteur - g.haut }}
        />

        <button
          type="button" className="jeu__sortie"
          onClick={() => (etat.current.ctx !== null && etape === 'pret' ? suspendre('echap') : onQuitter())}
          style={portrait ? { left: 30, top: g.hauteur - 150 } : { left: g.ox + 24, top: g.oy + 1080 - 70 }}
        >
          Pause <kbd>Échap</kbd>
        </button>
      </Scene>
      <BoutonSon className="jeu__son" />
    </div>
  );
}
