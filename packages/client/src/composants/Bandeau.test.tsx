import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Bandeau } from './Bandeau.js';

describe('le bandeau de jeu', () => {
  it('ne porte plus que la sortie, le titre et la progression', () => {
    render(
      <Bandeau
        titre="Veilleuse" sousTitre="" progression={0.4}
        onQuitter={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /ralentir|accélérer/i })).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  });

  it('borne la progression, qu’on la lui donne négative ou au-delà de un', () => {
    const { rerender } = render(
      <Bandeau titre="V" sousTitre="" progression={-0.3} onQuitter={vi.fn()} />,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    rerender(<Bandeau titre="V" sousTitre="" progression={1.4} onQuitter={vi.fn()} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('porte le bouton de son commun', () => {
    render(
      <Bandeau titre="Veilleuse" sousTitre="" progression={0} onQuitter={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: /son|volume/i })).toBeInTheDocument();
  });

  it('appelle onQuitter au clic sur Quitter', () => {
    const onQuitter = vi.fn();
    const { getByRole } = render(
      <Bandeau titre="Veilleuse" sousTitre="" progression={0} onQuitter={onQuitter} />,
    );
    getByRole('button', { name: /quitter/i }).click();
    expect(onQuitter).toHaveBeenCalled();
  });
});
