import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Annonce } from './Annonce.js';

describe('l’annonce de verdict', () => {
  it('se positionne sur la colonne frappée, pas au centre', () => {
    render(<Annonce texte="PARFAIT" voie={3} cle={1} />);
    const el = screen.getByText('PARFAIT');
    // 4 voies : la voie 3 (la dernière) est centrée sur 87,5 % de la largeur.
    expect(el).toHaveStyle({ left: '87.5%' });
  });

  it('ne rend rien sans texte', () => {
    const { container } = render(<Annonce texte="" voie={0} cle={1} />);
    expect(container.firstChild).toBeNull();
  });
});
