/**
 * L'écran de jeu.
 *
 * ─── DEUX HORLOGES, ET UNE SEULE FAIT AUTORITÉ ──────────────────────────────
 *
 * `requestAnimationFrame` sert à **dessiner**, et à rien d'autre. Chaque image
 * demande sa position à l'horloge audio, plutôt que d'accumuler un compteur : un
 * compteur d'images dérive de quelques millisecondes par seconde, ce qui ne se
 * voit pas tout de suite et finit par faire tomber les notes à côté du son sans
 * qu'on comprenne pourquoi.
 *
 * Un tap est jugé sur `ctx.currentTime` lu **dans le gestionnaire d'évènement**,
 * au plus près du geste.
 *
 * ─── L'ÉTAT DE LA PARTIE VIT DANS DES RÉFÉRENCES ────────────────────────────
 *
 * Les notes jugées, la série, le curseur : tout cela change plusieurs fois par
 * seconde et n'a aucune raison de provoquer un rendu React. Seul le bandeau —
 * points, série — passe par un état, et il est rafraîchi à la frappe, pas à
 * l'image.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  COMPTE_NEUF, VERDICT, compter, corriger, dureeDe, echues, instantDe, juger,
  precisionDe, rangDe, repartir, secondesParPas, viser,
  type Calibration, type Compte, type Difficulte, type Morceau, type Verdict,
} from '@rythmotom/engine';

import { Chef } from '../audio/chef.js';
import { Synthe } from '../audio/synthe.js';
import { dessiner, LIGNE, type Eclat } from '../rendu/piste.js';
import { Voies } from '../composants/Voies.js';

/** Ce qu'on affiche à la frappe, le temps d'une demi-seconde. */
const LIBELLE: Partial<Record<Verdict, string>> = {
  [VERDICT.PARFAIT]: 'PARFAIT',
  [VERDICT.BIEN]: 'BIEN',
  [VERDICT.PASSABLE]: 'PASSABLE',
  [VERDICT.MANQUEE]: 'RATÉ',
};

/** Combien de temps on laisse tourner l'accompagnement après la dernière note. */
const QUEUE = 1.6;

export interface Resultat {
  readonly compte: Compte;
  readonly precision: number;
  readonly rang: ReturnType<typeof rangDe>;
}

interface Props {
  readonly morceau: Morceau;
  readonly difficulte: Difficulte;
  readonly calibration: Calibration;
  readonly anticipation: number;
  readonly volume: number;
  readonly onFini: (r: Resultat) => void;
  readonly onQuitter: () => void;
}

export function Jeu({
  morceau, difficulte, calibration, anticipation, volume, onFini, onQuitter,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [compte, setCompte] = useState<Compte>(COMPTE_NEUF);
  const [annonce, setAnnonce] = useState<{ texte: string; cle: number } | null>(null);
  const [pret, setPret] = useState(false);

  // Tout ce qui change plus vite que l'affichage.
  const etat = useRef({
    synthe: null as Synthe | null,
    chef: null as Chef | null,
    notes: repartir(morceau, difficulte).aJouer,
    jugees: new Set<number>(),
    curseur: 0,
    compte: COMPTE_NEUF,
    eclats: [] as Eclat[],
    enfoncees: [false, false, false, false],
    onde: null as Uint8Array<ArrayBuffer> | null,
    fini: false,
  });

  const frapper = useCallback((voie: number) => {
    const e = etat.current;
    const synthe = e.synthe;
    if (synthe === null || e.chef === null || e.fini) return;

    const brut = e.chef.position();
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
    e.compte = compter(e.compte, verdict);

    // La note sonne **à l'instant du tap**, et non à sa place théorique : c'est
    // la seule façon d'entendre son propre décalage. La recaler sur la grille
    // flatterait le joueur et ne lui apprendrait rien.
    synthe.note(
      morceau.melodie.timbre, note.note.midi, synthe.ctx.currentTime,
      note.note.duree * secondesParPas(morceau), morceau.melodie.volume,
    );

    e.eclats.push({
      voie, quand: brut,
      qualite: verdict === VERDICT.PARFAIT ? 1 : verdict === VERDICT.BIEN ? 0.7 : 0.4,
    });
    setCompte(e.compte);
    setAnnonce({ texte: LIBELLE[verdict] ?? '', cle: performance.now() });

    // Le même retour haptique que Bataillotom : huit millisecondes, assez pour
    // sentir que le geste a été pris, trop court pour être un buzz.
    navigator.vibrate?.(8);
  }, [calibration, morceau]);

  // ─── Montage : le son, puis la boucle de dessin ────────────────────────────
  useEffect(() => {
    const AudioCtor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor === undefined) return undefined;

    const ctx = new AudioCtor();
    const synthe = new Synthe(ctx);
    synthe.reglerVolume(volume);

    const { aJouer, machine } = repartir(morceau, difficulte);
    const chef = new Chef(synthe, morceau, machine);

    const e = etat.current;
    e.synthe = synthe;
    e.chef = chef;
    e.notes = aJouer;
    e.jugees = new Set();
    e.curseur = 0;
    e.compte = COMPTE_NEUF;
    e.eclats = [];
    e.fini = false;
    e.onde = new Uint8Array(synthe.analyseur.frequencyBinCount);

    // Une demi-seconde avant le premier son : le temps que le contexte démarre
    // pour de bon, et que l'œil trouve la ligne de frappe.
    const depart = ctx.currentTime + 0.5;
    void ctx.resume().then(() => {
      chef.demarrer(depart);
      setPret(true);
    });

    const duree = dureeDe(morceau);
    let image = 0;

    const boucle = () => {
      image = requestAnimationFrame(boucle);
      const canvas = canvasRef.current;
      if (canvas === null) return;

      const position = chef.position();

      // Les notes dont la fenêtre s'est refermée sont perdues, et il faut le
      // dire au moment où cela devient vrai.
      const instantJuge = corriger(position, calibration);
      const perdues = echues(e.notes, e.jugees, instantJuge);
      if (perdues.length > 0) {
        for (const i of perdues) {
          e.jugees.add(i);
          e.compte = compter(e.compte, VERDICT.MANQUEE);
          const note = e.notes[i];
          if (note !== undefined) e.eclats.push({ voie: note.voie, quand: position, qualite: 0 });
        }
        setCompte(e.compte);
        setAnnonce({ texte: 'RATÉ', cle: performance.now() });
      }

      while (e.curseur < e.notes.length
        && (e.notes[e.curseur] as { instant: number }).instant < position - 0.5) {
        e.curseur += 1;
      }
      e.eclats = e.eclats.filter((x) => position - x.quand < 0.4);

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

      if (e.onde !== null) synthe.analyseur.getByteTimeDomainData(e.onde);

      const parMesure = instantDe(morceau, morceau.pasParTemps * morceau.tempsParMesure);
      dessiner(c2d, {
        largeur, hauteur, couleur: morceau.couleur, position, anticipation,
        notes: e.notes, curseur: e.curseur, jugees: e.jugees, onde: e.onde,
        eclats: e.eclats, enfoncees: e.enfoncees,
        pulsation: position > 0 ? ((position % parMesure) / parMesure) : 0,
      });

      if (!e.fini && position > duree + QUEUE) {
        e.fini = true;
        chef.arreter();
        onFini({
          compte: e.compte,
          precision: precisionDe(e.compte),
          rang: rangDe(precisionDe(e.compte)),
        });
      }
    };
    image = requestAnimationFrame(boucle);

    return () => {
      cancelAnimationFrame(image);
      chef.arreter();
      void ctx.close();
      e.synthe = null;
      e.chef = null;
    };
  }, [morceau, difficulte, anticipation, calibration, volume, onFini]);

  // ─── Le clavier ────────────────────────────────────────────────────────────
  useEffect(() => {
    const TOUCHES: Readonly<Record<string, number>> = {
      d: 0, f: 1, j: 2, k: 3,
      ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
    };
    const bas = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { onQuitter(); return; }
      const voie = TOUCHES[ev.key];
      if (voie === undefined || ev.repeat) return;
      ev.preventDefault();
      etat.current.enfoncees[voie] = true;
      frapper(voie);
    };
    const haut = (ev: KeyboardEvent) => {
      const voie = TOUCHES[ev.key];
      if (voie !== undefined) etat.current.enfoncees[voie] = false;
    };
    window.addEventListener('keydown', bas);
    window.addEventListener('keyup', haut);
    return () => {
      window.removeEventListener('keydown', bas);
      window.removeEventListener('keyup', haut);
    };
  }, [frapper, onQuitter]);

  return (
    <div className="jeu">
      <header className="jeu__bandeau">
        <button type="button" className="jeu__sortie" onClick={onQuitter}>
          ← Quitter
        </button>
        <p className="jeu__titre">
          {morceau.titre} <span>{difficulte}</span>
        </p>
        <p className="jeu__points">
          {compte.points.toLocaleString('fr-FR')}
          {compte.serie >= 5 && <span className="jeu__serie">×{compte.serie}</span>}
        </p>
      </header>

      <div className="jeu__scene">
        <canvas ref={canvasRef} className="jeu__toile" />
        {annonce !== null && (
          <p key={annonce.cle} className="jeu__annonce" style={{ top: `${LIGNE * 100 - 14}%` }}>
            {annonce.texte}
          </p>
        )}
        {!pret && <p className="jeu__attente">on accorde…</p>}
        <Voies
          onFrappe={frapper}
          onEnfonce={(voie, oui) => { etat.current.enfoncees[voie] = oui; }}
          couleur={morceau.couleur}
        />
      </div>
    </div>
  );
}
