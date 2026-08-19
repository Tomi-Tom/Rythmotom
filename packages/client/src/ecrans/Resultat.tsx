/**
 * Le résultat.
 *
 * Il tient en deux nombres et un rang. Le détail — parfaites, bien, passables,
 * ratées — est là pour qui veut comprendre où il perd, mais il n'est pas le
 * sujet : dans ce jeu, on a déjà entendu où l'on a perdu.
 *
 * Les frappes dans le vide sont comptées à part et sans reproche. Elles ne
 * coûtent ni série ni précision, et les afficher sert seulement à dire au joueur
 * qu'il tape trop, ce qu'on ne peut pas deviner en écoutant.
 */

import { sansFaute, toutParfait, type Compte, type Difficulte, type Rang } from '@rythmotom/engine';

import { couleurDe, titreDe, type Epreuve } from '../lib/epreuve.js';

interface Props {
  readonly epreuve: Epreuve;
  readonly difficulte: Difficulte;
  readonly compte: Compte;
  readonly precision: number;
  readonly rang: Rang;
  readonly record: boolean;
  readonly onRejouer: () => void;
  readonly onAccueil: () => void;
}

export function Resultat({
  epreuve, difficulte, compte, precision, rang, record, onRejouer, onAccueil,
}: Props) {
  const mention = toutParfait(compte)
    ? 'Tout parfait'
    : sansFaute(compte) ? 'Sans faute' : null;

  return (
    <section className="ecran resultat" style={{ ['--teinte' as string]: couleurDe(epreuve) }}>
      <p className="resultat__morceau">{titreDe(epreuve)} · {difficulte}</p>

      <p className={`resultat__rang resultat__rang--${rang}`}>{rang}</p>
      {mention !== null && <p className="resultat__mention">{mention}</p>}
      {record && <p className="resultat__record">nouveau record</p>}

      <p className="resultat__points">{compte.points.toLocaleString('fr-FR')}</p>
      <p className="resultat__precision">{(precision * 100).toFixed(1)} % de précision</p>

      <dl className="resultat__detail">
        <div><dt>Parfaites</dt><dd>{compte.parfait}</dd></div>
        <div><dt>Bien</dt><dd>{compte.bien}</dd></div>
        <div><dt>Passables</dt><dd>{compte.passable}</dd></div>
        <div><dt>Ratées</dt><dd>{compte.manquee}</dd></div>
        {compte.tenue + compte.lachee > 0 && (
          <div><dt>Tenues</dt><dd>{compte.tenue} / {compte.tenue + compte.lachee}</dd></div>
        )}
        <div><dt>Plus longue série</dt><dd>{compte.meilleureSerie}</dd></div>
        {compte.vide > 0 && <div><dt>Dans le vide</dt><dd>{compte.vide}</dd></div>}
      </dl>

      <div className="resultat__boutons">
        <button type="button" className="jouer" onClick={onRejouer}>Rejouer</button>
        <button type="button" className="ecran__retour ecran__retour--plat" onClick={onAccueil}>
          Choisir un autre morceau
        </button>
      </div>
    </section>
  );
}
