/**
 * Le résultat.
 *
 * Il tient dans le cadre commun — verdict, chiffre, trois lignes, puis
 * REJOUER · L'ARCADE · PARTAGER dans cet ordre, comme dans les onze jeux.
 * Le rang *est* le verdict : c'est le mot que ce jeu prononce à la fin.
 *
 * Le tableau de comptes d'avant — parfaites, bien, passables, ratées, tenues —
 * ne tient pas dans trois lignes, et il disait de toute façon la mauvaise
 * chose : *combien*, jamais *quand*. Le contenu libre que `<EcranFin>` réserve
 * au jeu porte donc la frise des ratés, qui situe chaque trou dans le morceau.
 *
 * Les frappes dans le vide restent comptées à part et sans reproche. Elles ne
 * coûtent ni série ni précision, et les afficher sert seulement à dire au
 * joueur qu'il tape trop, ce qu'on ne peut pas deviner en écoutant.
 */

import { EcranFin } from '@tombp/arcade';

import { sansFaute, toutParfait, type Compte, type Difficulte, type Rang } from '@rythmotom/engine';

import { Frise } from '../composants/Frise.js';
import { couleurDe, titreDe, type Epreuve } from '../lib/epreuve.js';

interface Props {
  readonly epreuve: Epreuve;
  readonly difficulte: Difficulte;
  readonly compte: Compte;
  readonly precision: number;
  readonly rang: Rang;
  readonly record: boolean;
  /** Les instants, en secondes, des notes manquées ou lâchées. */
  readonly ratees: readonly number[];
  readonly duree: number;
  readonly onRejouer: () => void;
  readonly onAccueil: () => void;
}

export function Resultat({
  epreuve, difficulte, compte, precision, rang, record, ratees, duree, onRejouer, onAccueil,
}: Props) {
  const parfait = toutParfait(compte);
  const mention = parfait
    ? 'Tout parfait'
    : sansFaute(compte)
      ? 'Sans faute'
      : record
        ? 'nouveau record'
        : `série la plus longue : ${compte.meilleureSerie}`;

  return (
    <div
      /* Le « tout parfait » sature le tube : c'est la seule fois de la partie
         où le blanc l'emporte sur la couleur du morceau. */
      className={`resultat resultat--${rang} ${parfait ? 'resultat--parfait' : ''}`.trim()}
      style={{ ['--teinte' as string]: couleurDe(epreuve) }}
    >
      <EcranFin
        id="TBP-010"
        verdict={rang}
        chiffre={compte.points.toLocaleString('fr-FR')}
        lignes={[
          `${titreDe(epreuve)} · ${difficulte}`,
          `${(precision * 100).toFixed(1)} % de précision`,
          mention,
        ]}
        surRejouer={onRejouer}
        /* Après les trois du cadre commun, jamais avant : l'ordre imposé est
           le seul point où le paquet décide à la place du jeu. */
        actions={[{ libelle: 'AUTRE MORCEAU', surClic: onAccueil }]}
      >
        <Frise ratees={ratees} duree={duree} />

        <dl className="resultat__detail">
          <div><dt>Parfaites</dt><dd>{compte.parfait}</dd></div>
          <div><dt>Bien</dt><dd>{compte.bien}</dd></div>
          <div><dt>Passables</dt><dd>{compte.passable}</dd></div>
          <div><dt>Ratées</dt><dd>{compte.manquee}</dd></div>
          {compte.tenue + compte.lachee > 0 && (
            <div><dt>Tenues</dt><dd>{compte.tenue} / {compte.tenue + compte.lachee}</dd></div>
          )}
          {compte.vide > 0 && <div><dt>Dans le vide</dt><dd>{compte.vide}</dd></div>}
        </dl>
      </EcranFin>
    </div>
  );
}
