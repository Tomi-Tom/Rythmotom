/**
 * La signature de l'auteur.
 *
 * Elle n'apparaît que hors du morceau — accueil et résultat — jamais pendant.
 * Un lien externe posé sur le trajet du pouce d'un jeu où l'on frappe l'écran
 * deux fois par seconde finirait par s'ouvrir en pleine phrase.
 *
 * Le domaine nu ne répond pas : seul `www` est servi. Ces quatre lettres sont
 * la différence entre une signature et un lien mort.
 */

const AUTEUR_URL = 'https://www.tombp.fr';

export function Signature() {
  return (
    <p className="signature">
      fait par{' '}
      <a href={AUTEUR_URL} target="_blank" rel="noopener noreferrer" className="signature__nom">
        Tomi-Tom
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
    </p>
  );
}
