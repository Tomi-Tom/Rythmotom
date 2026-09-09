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
