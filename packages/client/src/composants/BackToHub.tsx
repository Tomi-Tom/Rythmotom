/**
 * Le chemin du retour vers le hub des mini-jeux.
 *
 * Un jeu dont on ne sort pas est un cul-de-sac. Discret, jamais concurrent des
 * commandes de jeu — mais **44 px de haut** : la règle vaut pour tout ce qui se
 * touche, et c'est justement sur les commandes qui paraissent mineures que la
 * collection entière s'était fait prendre.
 */

const HUB_URL = 'https://arcade.tombp.fr';

export function BackToHub() {
  return (
    <a className="hub-lien" href={HUB_URL} title="Retour au hub des mini-jeux">
      <span aria-hidden="true">◆</span> Arcade
    </a>
  );
}
