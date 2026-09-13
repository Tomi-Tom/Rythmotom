/**
 * Le décompte avant la première note — signature 1/8 de « la borne d'écoute
 * de minuit ».
 *
 * Veilleuse laisse huit secondes et demie avant sa première note : le morceau
 * n'est pas raccourci — c'est une introduction écrite, et l'accompagnement y
 * joue — mais rien à l'écran ne disait quand il fallait poser les doigts, et
 * l'on croyait que le jeu n'avait pas démarré. Quatre battements chiffrés,
 * calés sur la mesure du morceau, transforment cette attente en entrée.
 *
 * Purement présentationnel : un battement, un total, et rien d'autre.
 */

interface Props {
  /** 0 à `total` exclu pendant le décompte ; `total` ou plus : rien à montrer. */
  readonly battement: number;
  readonly total: number;
}

export function Decompte({ battement, total }: Props) {
  if (battement >= total || battement < 0) return null;

  const chiffre = total - battement;

  return (
    // La `key` relance l'animation à chaque chiffre : sans elle, React réutilise
    // le nœud, le texte change et rien ne bouge.
    <p className="decompte" key={chiffre} aria-live="polite">
      {chiffre}
    </p>
  );
}
