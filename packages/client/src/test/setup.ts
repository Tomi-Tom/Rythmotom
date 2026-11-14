/**
 * Le socle des tests de rendu.
 *
 * `jest-dom/vitest` ajoute les matchers de DOM (`toHaveTextContent`,
 * `toBeInTheDocument`…). Le `cleanup` explicite, lui, n'est pas décoratif :
 * `@testing-library/react` ne le pose tout seul que si le lanceur expose un
 * `afterEach` global, et Vitest ne le fait pas ici (`globals` reste à `false`).
 * Sans cette ligne, le rendu d'un test reste dans le document pour le suivant,
 * et `getByRole` trouve deux boutons au lieu d'un.
 */
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import '@testing-library/jest-dom/vitest';

afterEach(() => {
  cleanup();
});

/*
 * jsdom n'a pas de canvas : sans paquet natif, `getContext` écrit « Not
 * implemented » dans la console à chaque toile du décor. On lui fait rendre
 * `null`, ce que le décor sait déjà traiter — il ne peint rien, et se tait.
 */
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
}
