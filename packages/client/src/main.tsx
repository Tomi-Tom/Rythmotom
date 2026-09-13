import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.js';

/*
 * La feuille du cadre commun d'abord, la nôtre ensuite.
 *
 * `arcade.css` pose ses quatre variables en `:where(:root)`, donc sans
 * spécificité : c'est `styles.css` qui les rebranche sur la palette de la
 * borne, et il doit pour cela être lu après.
 */
import '@tombp/arcade/arcade.css';
import './styles.css';

const racine = document.getElementById('root');
if (racine === null) throw new Error('racine introuvable');

createRoot(racine).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
