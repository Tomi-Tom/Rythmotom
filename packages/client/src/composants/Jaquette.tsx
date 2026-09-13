/**
 * La pochette d'un morceau, dessinée plutôt que chargée.
 *
 * ─── POURQUOI UNE POCHETTE ──────────────────────────────────────────────────
 *
 * Le menu était une liste de lignes de texte. C'est lisible, et c'est
 * exactement ce qu'aucun jeu de rythme ne fait : on y choisit un morceau à
 * l'**image**, on la reconnaît avant d'avoir lu le titre, et c'est elle qu'on
 * cherche des yeux la fois suivante. Une liste ne se mémorise pas ; une
 * pochette, si.
 *
 * ─── POURQUOI PROCÉDURALE ───────────────────────────────────────────────────
 *
 * Seize pochettes en image, même bien compressées, c'est trois cents
 * kilo-octets et seize fichiers à fabriquer à la main à chaque ajout de
 * morceau. Dessinées, elles coûtent deux kilo-octets de code pour un nombre
 * illimité de morceaux, elles héritent de la couleur de la piste — donc la
 * pochette, la cartouche et les notes se répondent — et un morceau importé
 * depuis l'appareil du joueur en reçoit une comme les autres.
 *
 * Le motif est tiré du nom : le même morceau a toujours la même pochette, et
 * deux morceaux voisins dans la liste en ont rarement la même.
 */

/**
 * Une graine stable tirée du nom.
 *
 * FNV-1a puis l'avalanche de MurmurHash. Le premier jet se contentait de
 * `n * 31 + c`, dont les bits de poids faible sont mal mélangés : **sept
 * pochettes sur seize** tombaient sur le même motif, ce qui se voit
 * immédiatement dans un rayon où elles sont côte à côte. Le mélange final coûte
 * quatre opérations et répartit correctement.
 */
function graineDe(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Le glyphe en filigrane : la première lettre, en capitale. */
const initialeDe = (titre: string): string => (titre.trim()[0] ?? '?').toUpperCase();

interface Props {
  readonly id: string;
  readonly titre: string;
  readonly couleur: string;
  /** Ce qui joue le morceau, écrit en clair dans un coin de la pochette. */
  readonly sorte: 'synthese' | 'voix' | 'bande';
}

/** Le libellé de coin, en japonais : c'est une étiquette, pas une phrase. */
const MARQUE: Readonly<Record<Props['sorte'], string>> = {
  synthese: '内蔵',
  voix: 'ボーカル',
  bande: '録音',
};

export function Jaquette({ id, titre, couleur, sorte }: Props) {
  const graine = graineDe(id);
  const motif = graine % 7;
  // Rotation et échelle propres à chaque pochette : sept figures pour un
  // répertoire qui peut en compter trente, deux morceaux finiront par partager
  // la même — ces deux variations suffisent à ce qu'on ne le remarque pas.
  const angle = (graine >> 3) % 90;
  const echelle = 1 + (((graine >> 11) % 5) * 0.09);
  const cle = `j${graine.toString(36)}`;

  return (
    <svg className="jaquette" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={`${cle}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={couleur} stopOpacity="0.55" />
          <stop offset="55%" stopColor="#04060f" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#04060f" />
        </linearGradient>
        <clipPath id={`${cle}c`}>
          <rect x="0" y="0" width="100" height="100" rx="4" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${cle}c)`}>
        <rect x="0" y="0" width="100" height="100" fill={`url(#${cle}f)`} />

        <g
          transform={`rotate(${angle} 50 50) translate(50 50) scale(${echelle}) translate(-50 -50)`}
          stroke={couleur}
          fill="none"
        >
          {motif === 0 && (
            // La cible. C'est la forme du récepteur de la piste, et elle dit
            // sans un mot de quel jeu il s'agit.
            <g opacity="0.5">
              {[12, 24, 36, 48, 60].map((r) => (
                <circle key={r} cx="34" cy="62" r={r} strokeWidth="2" />
              ))}
            </g>
          )}
          {motif === 1 && (
            // Le soleil levant, en rayons. Le cliché du genre, et il fonctionne.
            <g opacity="0.45">
              {Array.from({ length: 12 }, (_, i) => (
                <path
                  key={i}
                  d={`M50 50 L${50 + 120 * Math.cos((i * 30 - 90) * (Math.PI / 180))} `
                    + `${50 + 120 * Math.sin((i * 30 - 90) * (Math.PI / 180))}`}
                  strokeWidth="7"
                />
              ))}
            </g>
          )}
          {motif === 2 && (
            <g opacity="0.42">
              {Array.from({ length: 7 }, (_, i) => (
                <path key={i} d={`M${-40 + i * 26} 140 L${30 + i * 26} -40`} strokeWidth="9" />
              ))}
            </g>
          )}
          {motif === 3 && (
            // Une onde carrée géante : le signal lui-même, agrandi jusqu'à
            // devenir un motif.
            <path
              d="M-20 70 L5 70 L5 30 L30 30 L30 70 L55 70 L55 30 L80 30 L80 70 L120 70"
              strokeWidth="8"
              opacity="0.5"
            />
          )}
          {motif === 4 && (
            <g opacity="0.5">
              <path d="M50 6 L94 88 L6 88 Z" strokeWidth="3" />
              <path d="M50 30 L74 76 L26 76 Z" strokeWidth="2" opacity="0.7" />
            </g>
          )}
          {motif === 5 && (
            // Un damier partiel : la grille de la piste, vue de dessus.
            <g opacity="0.4">
              {Array.from({ length: 4 }, (_, l) => Array.from({ length: 4 }, (_, c) => (
                (l + c) % 2 === 0 ? (
                  <rect key={`${l}-${c}`} x={c * 25} y={l * 25} width="25" height="25" strokeWidth="2" />
                ) : null
              )))}
            </g>
          )}
          {motif === 6 && (
            // Des chevrons : la direction, qui est ce que la piste demande de
            // lire avant tout le reste.
            <g opacity="0.45">
              {[0, 26, 52, 78].map((y) => (
                <path key={y} d={`M8 ${y} L50 ${y + 22} L92 ${y}`} strokeWidth="6" />
              ))}
            </g>
          )}
        </g>

        {/* L'initiale en filigrane : elle donne à la pochette un centre, et
            c'est elle qu'on reconnaît de loin dans un carrousel. */}
        <text
          className="jaquette__initiale"
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fill={couleur}
        >
          {initialeDe(titre)}
        </text>

        <text className="jaquette__marque" x="6" y="94" lang="ja" fill={couleur}>
          {MARQUE[sorte]}
        </text>
      </g>

      <rect
        x="0.75" y="0.75" width="98.5" height="98.5" rx="4"
        fill="none" stroke={couleur} strokeWidth="1.5" opacity="0.7"
      />
    </svg>
  );
}
