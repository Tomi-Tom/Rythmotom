/**
 * Écouter un morceau avant de le lancer.
 *
 * ─── POURQUOI C'EST NÉCESSAIRE ──────────────────────────────────────────────
 *
 * Le menu montre un titre, un tempo et un niveau. Cela suffit à choisir entre
 * douze bandes qu'on connaît ; cela ne suffit plus du tout à quatre cents, dont
 * la plupart sont des titres qu'on n'a jamais lus. Sans écoute, choisir revient
 * à lancer une partie pour découvrir le morceau, puis quitter — ce qui coûte un
 * décompte, un chargement et un retour à chaque essai.
 *
 * ─── ÉLÉMENT AUDIO, PAS WEB AUDIO ───────────────────────────────────────────
 *
 * Le jeu passe par Web Audio parce qu'il lui faut une horloge à la milliseconde
 * et un tampon décodé d'avance. Une pré-écoute n'a besoin ni de l'un ni de
 * l'autre : elle doit démarrer **vite**, et un `<audio>` diffuse en continu
 * sans attendre d'avoir décodé trois minutes de musique. Sur un morceau de dix
 * méga-octets, la différence est de plusieurs secondes.
 *
 * ─── ON N'ENTRE PAS PAR LE DÉBUT ────────────────────────────────────────────
 *
 * Les intros ne ressemblent pas aux morceaux : trente secondes de nappe ne
 * disent rien d'un titre qui frappe à 200. On entre au tiers, là où le morceau
 * est installé — c'est ce que font les bornes, et pour la même raison.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/** Où l'on entre dans le morceau, en fraction de sa durée. */
const ENTREE = 0.34;

/** Durée du fondu d'entrée et de sortie, en millisecondes. */
const FONDU = 400;

interface Props {
  /** L'adresse du fichier. Change à chaque morceau choisi. */
  readonly fichier: string;
  readonly duree: number;
  readonly volume: number;
}

export function Preecoute({ fichier, duree, volume }: Props) {
  const [joue, setJoue] = useState(false);
  const element = useRef<HTMLAudioElement | null>(null);
  const fondu = useRef<number | null>(null);

  const arreter = useCallback(() => {
    if (fondu.current !== null) window.clearInterval(fondu.current);
    const a = element.current;
    if (a === null) { setJoue(false); return; }

    // Un fondu de sortie plutôt qu'une coupure : arrêter net une bande en
    // plein milieu fait un clic désagréable, et l'on passe son temps à changer
    // de morceau dans ce menu.
    const pas = volume / (FONDU / 40);
    fondu.current = window.setInterval(() => {
      a.volume = Math.max(0, a.volume - pas);
      if (a.volume <= 0.001) {
        if (fondu.current !== null) window.clearInterval(fondu.current);
        a.pause();
      }
    }, 40);
    setJoue(false);
  }, [volume]);

  // Changer de morceau coupe l'écoute : entendre l'un pendant qu'on en regarde
  // un autre serait plus troublant qu'utile.
  useEffect(() => {
    arreter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichier]);

  // Et quitter l'accueil aussi, sans quoi la bande continuerait sous le jeu.
  useEffect(() => () => {
    if (fondu.current !== null) window.clearInterval(fondu.current);
    element.current?.pause();
  }, []);

  const lancer = useCallback(() => {
    if (fondu.current !== null) window.clearInterval(fondu.current);
    const a = element.current ?? new Audio();
    element.current = a;

    if (a.src !== new URL(fichier, window.location.href).href) {
      a.src = fichier;
      /*
       * `metadata`, et surtout pas `none`.
       *
       * Avec `none`, le navigateur ne charge rien tant qu'on ne le lui demande
       * pas — et l'on attend alors `loadedmetadata` pour l'éternité, bouton
       * figé, sans erreur ni message. Il faut la durée pour savoir où entrer
       * dans le morceau, donc on la demande.
       */
      a.preload = 'metadata';
      a.load();
    }
    a.volume = 0;

    const partir = () => {
      // `duration` est parfois inconnue avant les métadonnées : la durée de
      // l'étiquette sert alors de repli, et un morceau plus court que prévu
      // reprend simplement au début.
      const totale = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : duree;
      a.currentTime = Math.max(0, Math.min(totale * ENTREE, totale - 1));
      void a.play().then(() => {
        const pas = volume / (FONDU / 40);
        fondu.current = window.setInterval(() => {
          a.volume = Math.min(volume, a.volume + pas);
          if (a.volume >= volume - 0.001 && fondu.current !== null) {
            window.clearInterval(fondu.current);
          }
        }, 40);
        setJoue(true);
      }).catch(() => setJoue(false));
    };

    if (a.readyState >= 1) partir();
    else {
      a.addEventListener('loadedmetadata', partir, { once: true });
      // Un fichier introuvable ou illisible ne doit pas laisser le bouton dans
      // un état d'attente qu'aucun geste ne dénoue.
      a.addEventListener('error', () => setJoue(false), { once: true });
    }
  }, [fichier, duree, volume]);

  return (
    <button
      type="button"
      className={`preecoute ${joue ? 'preecoute--joue' : ''}`}
      onClick={joue ? arreter : lancer}
      aria-label={joue ? 'Arrêter l’écoute' : 'Écouter un extrait'}
    >
      <span aria-hidden="true">{joue ? '⏸' : '▶'}</span>
      <span className="preecoute__mot">{joue ? 'Stop' : 'Écouter'}</span>
    </button>
  );
}
