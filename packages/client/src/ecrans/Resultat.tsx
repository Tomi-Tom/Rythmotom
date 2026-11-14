/**
 * Le résultat : le registre des sonneries, dans la cabine.
 *
 * La piste reste derrière, assombrie, les cloches à leur place. Un morceau
 * joué sans une fausse note passe d'abord par « À toute volée ! », en plein
 * écran, et le registre se pose ensuite — il est utilisable dès le début :
 * la volée ne capte aucun clic, et Entrée rejoue.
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

import { useEffect, useRef } from 'react';

import { EcranFin } from '@tombp/arcade';

import { sansFaute, type Compte, type Difficulte, type Rang } from '@rythmotom/engine';

import { Frise } from '../composants/Frise.js';
import { Cloches, Decor, Scene, useGeometrie } from '../clocher/Scene.js';
import { sansUneFausseNote } from '../clocher/retour.js';
import { Volee } from '../clocher/Volee.js';
import { titreDe, type Epreuve } from '../lib/epreuve.js';
import { creditDe } from '../pistes/credits.js';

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
  const g = useGeometrie();
  const registre = useRef<HTMLDivElement>(null);
  const parfait = sansUneFausseNote(compte);
  // La bande jouée est créditée ici aussi : c'est l'écran qu'on partage.
  const credit = epreuve.sorte === 'enregistrement' ? creditDe(epreuve.piste.id) : undefined;

  // Entrée rejoue : le premier bouton du cadre commun prend le focus.
  useEffect(() => {
    registre.current?.querySelector<HTMLElement>('.arcade-fin-action')?.focus({ preventScroll: true });
  }, []);

  const mention = parfait
    ? 'Sans une fausse note'
    : sansFaute(compte)
      ? 'Sans faute'
      : record
        ? 'nouveau record'
        : `série la plus longue : ${compte.meilleureSerie}`;

  return (
    <div className={`resultat resultat--${rang} ${parfait ? 'resultat--parfait' : ''}`.trim()}>
      <div className="resultat__piste" aria-hidden="true">
        <Scene g={g}>
          <Decor g={g} sorte="piste" />
          <Cloches g={g} />
        </Scene>
      </div>
      {parfait && <Volee g={g} titre={titreDe(epreuve)} total={compte.jugees} />}
      <div className="registre-fin" ref={registre}>
      <p className="registre-fin__tete">Registre des sonneries</p>
      <EcranFin
        id="TBP-010"
        verdict={rang}
        chiffre={compte.points.toLocaleString('fr-FR')}
        lignes={[
          `${titreDe(epreuve)} · ${difficulte}`,
          `${(precision * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % de précision`,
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
        {credit !== undefined && (
          <p className="resultat__credit">
            Bande&nbsp;: «&nbsp;{credit.titre}&nbsp;», <a href={credit.source} target="_blank" rel="noopener noreferrer">{credit.auteur}</a>
            {' '}({credit.ou}) · <a href={credit.licence.url} target="_blank" rel="noopener noreferrer">{credit.licence.nom}</a>
            {' · '}{credit.modification}
          </p>
        )}
      </EcranFin>
      </div>
    </div>
  );
}
