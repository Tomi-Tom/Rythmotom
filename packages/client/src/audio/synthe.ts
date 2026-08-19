/**
 * Le synthétiseur.
 *
 * Tout le son du jeu sort d'ici, et il n'y a pas un octet d'audio dans le
 * dépôt. Quatre oscillateurs, une enveloppe, un filtre et du bruit : c'est le
 * matériel d'une console de 1985, et c'est exactement ce qu'il faut pour que la
 * mélodie du joueur se détache de l'accompagnement sans qu'on ait à mixer quoi
 * que ce soit.
 *
 * ─── UNE VOIX PAR NOTE, JETÉE APRÈS USAGE ───────────────────────────────────
 *
 * Chaque note crée son oscillateur et son gain, les programme, puis les laisse
 * mourir. C'est le patron que Web Audio attend : un `OscillatorNode` ne se
 * rejoue pas, et l'API est faite pour qu'on en crée des milliers. Vouloir les
 * recycler dans une réserve reviendrait à réimplémenter, moins bien, ce que le
 * moteur audio fait déjà.
 *
 * ─── TOUT EST PROGRAMMÉ À L'AVANCE ──────────────────────────────────────────
 *
 * Aucune fonction de ce fichier ne joue « maintenant » : chacune prend un
 * instant dans le référentiel de `AudioContext.currentTime` et y place ses
 * évènements. C'est ce qui rend le morceau insensible aux hoquets du fil
 * principal — une image sautée ne décale pas la musique d'un échantillon.
 */

import { frequenceDe, PERCUSSION, TIMBRE, type Percussion, type Timbre } from '@rythmotom/engine';

/** L'attaque commune. Assez courte pour être nette, assez longue pour ne pas claquer. */
const ATTAQUE = 0.004;

/** Le réglage d'un timbre : forme d'onde, extinction, et place dans le spectre. */
interface Voix {
  readonly onde: OscillatorType;
  /** Secondes de descente après la fin de la note. */
  readonly extinction: number;
  /** Volume propre au timbre, avant le volume de la piste. */
  readonly gain: number;
  /** Coupure du filtre passe-bas, en hertz. `null` pour ne pas filtrer. */
  readonly coupure: number | null;
}

const VOIX: Readonly<Record<Timbre, Voix>> = {
  // Le carré est la seule onde qui reste audible sur le petit haut-parleur d'un
  // téléphone à travers la basse et la batterie : c'est pour cela que la
  // mélodie l'a, et rien d'autre.
  [TIMBRE.PULSE]: { onde: 'square', extinction: 0.09, gain: 0.22, coupure: 4200 },
  [TIMBRE.SCIE]: { onde: 'sawtooth', extinction: 0.06, gain: 0.3, coupure: 900 },
  [TIMBRE.TRIANGLE]: { onde: 'triangle', extinction: 0.35, gain: 0.3, coupure: 2400 },
};

export class Synthe {
  readonly ctx: AudioContext;
  /** Là où tout se rejoint, et où l'oscilloscope écoute. */
  readonly sortie: GainNode;
  readonly analyseur: AnalyserNode;
  private readonly bruit: AudioBuffer;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.sortie = ctx.createGain();
    this.sortie.gain.value = 0.9;

    this.analyseur = ctx.createAnalyser();
    // 2048 points : une fenêtre d'environ 46 ms à 44,1 kHz, soit à peu près une
    // double-croche rapide. Plus court, l'onde tremble ; plus long, elle traîne
    // derrière ce qu'on entend.
    this.analyseur.fftSize = 2048;
    this.analyseur.smoothingTimeConstant = 0.6;

    this.sortie.connect(this.analyseur);
    this.analyseur.connect(ctx.destination);

    this.bruit = fabriquerBruit(ctx);
  }

  /** Le volume général, de 0 à 1. */
  reglerVolume(v: number): void {
    this.sortie.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.02);
  }

  /**
   * Une note, à l'instant dit.
   *
   * `duree` est celle de la note tenue ; l'extinction du timbre s'y ajoute, ce
   * qui évite la coupure sèche qui trahit un synthétiseur mal réglé.
   */
  note(timbre: Timbre, midi: number, instant: number, duree: number, volume = 1): void {
    const voix = VOIX[timbre];
    const t = Math.max(instant, this.ctx.currentTime);
    const fin = t + Math.max(duree, 0.05);

    const osc = this.ctx.createOscillator();
    osc.type = voix.onde;
    osc.frequency.setValueAtTime(frequenceDe(midi), t);

    const enveloppe = this.ctx.createGain();
    const crete = voix.gain * volume;
    enveloppe.gain.setValueAtTime(0, t);
    enveloppe.gain.linearRampToValueAtTime(crete, t + ATTAQUE);
    // Une décroissance vers 70 % pendant la tenue : sans elle, une note longue
    // sonne comme un bourdon d'orgue et écrase la suivante.
    enveloppe.gain.linearRampToValueAtTime(crete * 0.7, fin);
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, fin + voix.extinction);

    let dernier: AudioNode = osc;
    if (voix.coupure !== null) {
      const filtre = this.ctx.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.setValueAtTime(voix.coupure, t);
      osc.connect(filtre);
      dernier = filtre;
    }
    dernier.connect(enveloppe);
    enveloppe.connect(this.sortie);

    osc.start(t);
    osc.stop(fin + voix.extinction + 0.02);
  }

  /**
   * Une note dont on ne connaît pas encore la fin.
   *
   * C'est ce que la tenue rend possible, et qui n'existe dans aucun jeu de
   * rythme sur piste enregistrée : **la note sonne tant que le doigt reste
   * posé.** Lâcher trop tôt coupe le son au milieu de la phrase, et l'on entend
   * le trou immédiatement — le jugement ne fait que confirmer ce que l'oreille
   * a déjà compris.
   *
   * La sécurité de huit secondes n'est pas une durée musicale : c'est le
   * garde-fou qui évite qu'un `pointerup` perdu — doigt sorti de l'écran,
   * onglet masqué — laisse un oscillateur sonner jusqu'à la fin de la partie.
   */
  noteTenue(timbre: Timbre, midi: number, instant: number, volume = 1): { relacher: (t: number) => void } {
    const voix = VOIX[timbre];
    const t = Math.max(instant, this.ctx.currentTime);
    const SECURITE = 8;

    const osc = this.ctx.createOscillator();
    osc.type = voix.onde;
    osc.frequency.setValueAtTime(frequenceDe(midi), t);

    const enveloppe = this.ctx.createGain();
    const crete = voix.gain * volume;
    enveloppe.gain.setValueAtTime(0, t);
    enveloppe.gain.linearRampToValueAtTime(crete, t + ATTAQUE);
    // Le maintien descend très lentement vers 80 % : une tenue parfaitement
    // plate sonne comme une sirène, et non comme un instrument.
    enveloppe.gain.linearRampToValueAtTime(crete * 0.8, t + SECURITE);

    let dernier: AudioNode = osc;
    if (voix.coupure !== null) {
      const filtre = this.ctx.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.setValueAtTime(voix.coupure, t);
      osc.connect(filtre);
      dernier = filtre;
    }
    dernier.connect(enveloppe);
    enveloppe.connect(this.sortie);

    osc.start(t);
    osc.stop(t + SECURITE);

    let relache = false;
    return {
      relacher: (quand: number) => {
        if (relache) return;
        relache = true;
        const fin = Math.max(quand, this.ctx.currentTime);
        // On annule le maintien programmé avant de descendre, sinon la rampe
        // longue continue de piloter le gain et la note ne s'éteint jamais.
        enveloppe.gain.cancelScheduledValues(fin);
        enveloppe.gain.setValueAtTime(Math.max(enveloppe.gain.value, 0.0001), fin);
        enveloppe.gain.exponentialRampToValueAtTime(0.0001, fin + voix.extinction);
        try {
          osc.stop(fin + voix.extinction + 0.02);
        } catch {
          // Déjà arrêté par la sécurité : il n'y a rien à faire, et surtout rien
          // à signaler.
        }
      },
    };
  }

  /**
   * Une pièce de batterie.
   *
   * Du bruit blanc passé dans un filtre, plus un oscillateur qui plonge pour la
   * grosse caisse. Aucun échantillon : une caisse claire échantillonnée pèserait
   * à elle seule plus que les trois morceaux réunis.
   */
  percussion(piece: Percussion, instant: number, volume = 1): void {
    const t = Math.max(instant, this.ctx.currentTime);

    if (piece === PERCUSSION.GROSSE) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      // 110 Hz qui tombent à 45 en cinq centièmes : c'est cette chute qui fait
      // entendre une peau frappée plutôt qu'un bip grave.
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.05);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.75 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      osc.connect(g);
      g.connect(this.sortie);
      osc.start(t);
      osc.stop(t + 0.24);
      return;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = this.bruit;

    const filtre = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    let duree: number;

    if (piece === PERCUSSION.CLAIRE) {
      filtre.type = 'bandpass';
      filtre.frequency.value = 1900;
      filtre.Q.value = 0.8;
      g.gain.setValueAtTime(0.42 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      duree = 0.18;
    } else {
      const ouvert = piece === PERCUSSION.OUVERT;
      filtre.type = 'highpass';
      filtre.frequency.value = 7500;
      g.gain.setValueAtTime((ouvert ? 0.2 : 0.16) * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (ouvert ? 0.3 : 0.05));
      duree = ouvert ? 0.32 : 0.07;
    }

    source.connect(filtre);
    filtre.connect(g);
    g.connect(this.sortie);
    // `stop` **après** `start`, toujours : l'appeler avant lève une
    // `InvalidStateError` et la pièce ne sonne pas du tout. L'erreur est
    // silencieuse à la composition — on croit simplement que la batterie est
    // mal réglée.
    source.start(t);
    source.stop(t + duree);
  }

  /**
   * Le clic du métronome de calibration.
   *
   * Volontairement sec et haut : on doit pouvoir le placer à l'oreille sans le
   * confondre avec une note du jeu, et sans que sa propre attaque introduise du
   * flou dans la mesure qu'on est en train de faire.
   */
  clic(instant: number, fort: boolean): void {
    const t = Math.max(instant, this.ctx.currentTime);
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(fort ? 1800 : 1200, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(fort ? 0.3 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);

    osc.connect(g);
    g.connect(this.sortie);
    osc.start(t);
    osc.stop(t + 0.05);
  }
}

/**
 * Une seconde de bruit blanc, fabriquée une fois.
 *
 * Le générateur pseudo-aléatoire du bruit n'a pas besoin d'être reproductible —
 * personne ne rejoue une caisse claire à l'identique — donc `Math.random` fait
 * l'affaire, ce qui n'est vrai nulle part ailleurs dans la collection.
 */
function fabriquerBruit(ctx: AudioContext): AudioBuffer {
  const tampon = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const donnees = tampon.getChannelData(0);
  for (let i = 0; i < donnees.length; i += 1) donnees[i] = Math.random() * 2 - 1;
  return tampon;
}
