/**
 * Le score, au coin bas gauche de la scène.
 *
 * Il est extrait pour une raison qui n'est pas l'élégance : c'est la seule
 * chose du jeu qu'un lecteur d'écran puisse honnêtement annoncer. La piste qui
 * défile est un canvas, les voies sont `aria-hidden` — une colonne entière
 * répond au doigt, il n'y a rien à décrire — et le verdict passe trop vite
 * pour être lu. Reste le score, en région `status` : « 12 400 » de temps en
 * temps vaut mieux qu'un silence complet.
 *
 * `polite` et non `assertive` : il change plusieurs fois par seconde, et
 * couper la parole à chaque note serait pire que se taire.
 */
import type { Compte } from '@rythmotom/engine';

interface Props {
  readonly compte: Compte;
}

export function Points({ compte }: Props) {
  return (
    <p className="jeu__points" role="status" aria-live="polite">
      {compte.points.toLocaleString('fr-FR')}
    </p>
  );
}
