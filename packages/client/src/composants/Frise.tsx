/**
 * La frise des ratés : où, dans le morceau, on a perdu.
 *
 * Le tableau de comptes que l'écran de résultat portait avant disait *combien*
 * de notes étaient tombées, jamais *quand*. C'est pourtant la seule chose
 * qu'on veut savoir en sortant : quatre ratés répartis sur trois minutes sont
 * une inattention, quatre ratés groupés à la soixantième seconde sont un
 * passage qu'on ne sait pas jouer — et l'on ne rejoue pas de la même façon
 * dans les deux cas.
 *
 * Elle occupe le contenu libre de `<EcranFin>`, que le cadre commun réserve
 * précisément à cela.
 *
 * Purement présentationnelle : des instants en secondes, une durée, et rien
 * d'autre. C'est ce qui la rend testable sans monter une partie.
 */

interface Props {
  /** Les instants, en secondes, des notes manquées ou lâchées. */
  readonly ratees: readonly number[];
  /** La durée du morceau, en secondes. Zéro ou moins : la frise ne s'affiche pas. */
  readonly duree: number;
}

export function Frise({ ratees, duree }: Props) {
  if (duree <= 0) return null;

  const mot = ratees.length > 1 ? 'notes ratées' : 'note ratée';
  const minutes = `${Math.floor(duree / 60)} min ${String(Math.round(duree % 60)).padStart(2, '0')}`;

  return (
    <figure className="frise">
      <figcaption className="frise__titre mono">
        {ratees.length === 0 ? 'aucun trou dans la mélodie' : 'où la mélodie s’est tue'}
      </figcaption>

      {/*
        `role="img"` avec un nom : sans lui, la frise est une suite de traits
        que rien n'annonce, et le résultat est muet pour qui ne la voit pas.
      */}
      <div
        className="frise__bande"
        role="img"
        aria-label={`${ratees.length} ${mot} sur ${minutes} de morceau`}
      >
        {ratees.map((t, i) => (
          <span
            // Deux ratés peuvent tomber sur le même instant, à deux voies
            // différentes : l'instant seul ne fait pas une clé.
            key={`${t}-${i}`}
            className="frise__trou"
            style={{ left: `${Math.min(100, Math.max(0, (t / duree) * 100))}%` }}
          />
        ))}
      </div>
    </figure>
  );
}
