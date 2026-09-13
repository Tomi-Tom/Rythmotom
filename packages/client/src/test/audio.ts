/**
 * Un `AudioContext` de fortune, qui compte au lieu de sonner.
 *
 * jsdom n'a pas de Web Audio, et c'est ce qui rendait la moitié de ce client
 * intestable : `Calibration` et `Jeu` sortent au premier `if` quand le
 * constructeur manque, donc tout ce qui vient après — la fin du métronome, le
 * verdict, le décompte — n'était jamais atteint par un test.
 *
 * `currentTime` est un champ ordinaire, écrit par le test : c'est ce qui
 * permet de faire passer douze temps de métronome sans attendre sept
 * secondes. Le reste rend des nœuds qui acceptent tout et ne font rien — la
 * seule chose qu'un test puisse honnêtement affirmer d'un son est qu'il a été
 * *demandé*, jamais ce qu'il donne à entendre.
 */

function parametre() {
  const p = {
    value: 0,
    setValueAtTime: () => p,
    linearRampToValueAtTime: () => p,
    exponentialRampToValueAtTime: () => p,
    setTargetAtTime: () => p,
    cancelScheduledValues: () => p,
  };
  return p;
}

function noeud() {
  return {
    connect: (suite: unknown) => suite,
    disconnect: () => {},
    start: () => {},
    stop: () => {},
    gain: parametre(),
    frequency: parametre(),
    Q: parametre(),
    detune: parametre(),
    playbackRate: parametre(),
    type: 'square',
    buffer: null as unknown,
    loop: false,
  };
}

export class ContexteFactice {
  state: AudioContextState = 'running';
  /** Écrit par le test pour faire avancer l'horloge audio. */
  currentTime = 0;
  sampleRate = 44100;
  destination = {} as AudioDestinationNode;

  createGain() { return noeud() as unknown as GainNode; }
  createOscillator() { return noeud() as unknown as OscillatorNode; }
  createBiquadFilter() { return { ...noeud(), type: 'lowpass' } as unknown as BiquadFilterNode; }
  createBufferSource() { return noeud() as unknown as AudioBufferSourceNode; }

  createAnalyser() {
    return {
      ...noeud(),
      fftSize: 2048,
      frequencyBinCount: 1024,
      smoothingTimeConstant: 0.6,
      getByteFrequencyData: (t: Uint8Array) => t.fill(0),
      getByteTimeDomainData: (t: Uint8Array) => t.fill(128),
    } as unknown as AnalyserNode;
  }

  createBuffer(canaux: number, longueur: number, frequence: number) {
    const donnees = new Float32Array(longueur);
    return {
      numberOfChannels: canaux,
      length: longueur,
      sampleRate: frequence,
      duration: longueur / frequence,
      getChannelData: () => donnees,
    } as unknown as AudioBuffer;
  }

  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

/**
 * Pose le faux contexte comme `AudioContext` global, et le rend.
 *
 * À défaire avec `vi.unstubAllGlobals()` — le `beforeEach` du socle le fait
 * déjà pour tout le monde.
 */
export function poserContexteFactice(
  stub: (nom: string, valeur: unknown) => void,
): ContexteFactice {
  const ctx = new ContexteFactice();
  stub('AudioContext', function Faux() { return ctx; });
  return ctx;
}
