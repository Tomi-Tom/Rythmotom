/**
 * La lecture d'un morceau enregistré.
 *
 * ─── LA MÊME HORLOGE QUE LE RESTE DU JEU ────────────────────────────────────
 *
 * On décode le fichier entier en mémoire et on le joue par un
 * `AudioBufferSourceNode`, plutôt qu'avec une balise `<audio>`. Ce n'est pas un
 * caprice : la balise expose `currentTime`, mais cette valeur est mise à jour
 * par le fil principal, arrondie, et sans rapport garanti avec ce que les
 * haut-parleurs sortent à l'instant même. Elle suffit pour un lecteur de
 * musique, jamais pour juger une frappe à trente millisecondes.
 *
 * Une source démarrée à `t0` dans le contexte audio donne, elle, une position
 * exacte : `currentTime - t0`. C'est la même horloge que les morceaux
 * synthétisés, donc le jugement, le rendu et la calibration ne changent pas
 * d'un mode à l'autre.
 *
 * ─── RATER ASSOURDIT ────────────────────────────────────────────────────────
 *
 * Sur les morceaux de la maison, une note ratée ne sonne pas : il reste un trou
 * dans la mélodie. Sur un enregistrement, on ne peut pas retirer une ligne d'un
 * mixage — alors la musique **recule**. Un passe-bas se ferme, le volume baisse
 * d'un tiers, et tout revient en un tiers de seconde.
 *
 * L'idée est la même : on entend son erreur avant de l'avoir lue.
 */

/** Combien de temps dure l'assourdissement d'une note ratée. */
const RETRAIT = 0.34;

export class Lecteur {
  readonly ctx: AudioContext;
  readonly sortie: GainNode;
  readonly analyseur: AnalyserNode;
  private readonly filtre: BiquadFilterNode;
  private readonly gain: GainNode;
  private tampon: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private origine = 0;
  private volume = 1;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;

    this.gain = ctx.createGain();
    this.filtre = ctx.createBiquadFilter();
    this.filtre.type = 'lowpass';
    // 18 kHz : au-dessus de ce que la plupart des gens entendent, donc le
    // filtre est transparent tant qu'on ne le ferme pas.
    this.filtre.frequency.value = 18_000;
    this.filtre.Q.value = 0.7;

    this.sortie = ctx.createGain();
    this.analyseur = ctx.createAnalyser();
    this.analyseur.fftSize = 2048;
    this.analyseur.smoothingTimeConstant = 0.6;

    this.gain.connect(this.filtre);
    this.filtre.connect(this.sortie);
    this.sortie.connect(this.analyseur);
    this.analyseur.connect(ctx.destination);
  }

  /** Va chercher le fichier et le décode. À faire avant de démarrer. */
  async charger(url: string): Promise<void> {
    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error(`musique introuvable : ${url}`);
    this.tampon = await this.ctx.decodeAudioData(await reponse.arrayBuffer());
  }

  reglerVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.gain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  /**
   * Lance la bande.
   *
   * `origine` est l'instant du contexte audio où elle doit partir ; `depuis` est
   * l'endroit du **morceau** où l'on entre. Le second existe pour l'éditeur, qui
   * passe son temps à réécouter les quatre mesures qu'on vient de corriger et
   * n'a aucune raison de repartir du début à chaque fois.
   *
   * L'origine enregistrée tient compte du décalage, de sorte que `position()`
   * continue de rendre l'endroit du morceau et non le temps écoulé depuis le
   * bouton.
   */
  demarrer(origine: number, depuis = 0): void {
    if (this.tampon === null) return;
    this.arreter();
    const source = this.ctx.createBufferSource();
    source.buffer = this.tampon;
    source.connect(this.gain);
    source.start(origine, Math.max(0, Math.min(depuis, this.tampon.duration)));
    this.source = source;
    this.origine = origine - depuis;
  }

  arreter(): void {
    if (this.source === null) return;
    try {
      this.source.stop();
    } catch {
      // Jamais démarrée : rien à arrêter, et rien à dire.
    }
    this.source.disconnect();
    this.source = null;
  }

  /** Où en est le morceau, en secondes. Négatif avant le départ. */
  position(): number {
    return this.ctx.currentTime - this.origine;
  }

  /**
   * La musique recule un instant.
   *
   * `setTargetAtTime` puis retour : la descente est immédiate et la remontée
   * douce, ce qui s'entend comme un décrochage plutôt que comme une coupure —
   * une coupure franche ferait croire à un bug de lecture.
   */
  assourdir(): void {
    const t = this.ctx.currentTime;
    this.filtre.frequency.cancelScheduledValues(t);
    this.filtre.frequency.setTargetAtTime(700, t, 0.01);
    this.filtre.frequency.setTargetAtTime(18_000, t + RETRAIT, 0.12);

    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setTargetAtTime(this.volume * 0.62, t, 0.01);
    this.gain.gain.setTargetAtTime(this.volume, t + RETRAIT, 0.12);
  }

  fermer(): void {
    this.arreter();
  }
}
