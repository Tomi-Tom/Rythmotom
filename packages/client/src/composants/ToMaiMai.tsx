/**
 * Le renvoi vers ToMaiMai, l'autre projet de rythme de la maison.
 *
 * ─── POURQUOI UN LIBELLÉ ET PAS UN LOGO ─────────────────────────────────────
 *
 * La demande d'origine était de poser ici le logo de **maimai**. C'est la
 * marque déposée de Sega, et l'afficher sur un jeu de rythme public laisserait
 * entendre une affiliation qui n'existe pas — ce qui est un problème d'une autre
 * nature que celui des fichiers audio, et tout aussi réel.
 *
 * « ToMaiMai » est le nom que porte le projet de Tom : c'est le sien, il peut
 * l'écrire. Posé dans la typographie que le jeu emploie partout ailleurs — les
 * étiquettes en kana des rayons, 内蔵音源, 録音, 持ち込み — il s'intègre mieux
 * qu'une image rapportée, et il ne promet rien de faux.
 *
 * 別館 : « l'annexe », le bâtiment d'à côté. C'est exactement ce qu'est ce lien,
 * et le mot fait le travail d'une icône sans en avoir les ennuis.
 *
 * ─── DISCRET, MAIS TOUCHABLE ────────────────────────────────────────────────
 *
 * Il porte la même classe que le retour vers l'arcade, donc les mêmes 44 px de
 * haut. La règle vaut pour tout ce qui se touche, et c'est sur les commandes
 * qui paraissent mineures que la collection s'était déjà fait prendre.
 */

const TOMAIMAI_URL = 'https://tomaimai-hub.tombp.fr';

export function ToMaiMai() {
  return (
    <a
      className="hub-lien"
      href={TOMAIMAI_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="ToMaiMai — l’autre jeu de rythme"
    >
      <span lang="ja" aria-hidden="true">別館</span> ToMaiMai
      <span className="sr-only"> (nouvel onglet)</span>
    </a>
  );
}
