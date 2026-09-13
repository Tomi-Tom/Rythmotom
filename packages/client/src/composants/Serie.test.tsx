import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { COMPTE_NEUF, VERDICT, compter } from '@rythmotom/engine';

import { Serie } from './Serie.js';

const suite = (n: number) => {
  let compte = COMPTE_NEUF;
  for (let i = 0; i < n; i += 1) compte = compter(compte, VERDICT.PARFAIT);
  return compte;
};

describe('la série', () => {
  it('reste invisible sous cinq notes tenues', () => {
    const { container } = render(<Serie compte={suite(3)} />);
    expect(container.firstChild).toBeNull();
  });

  it('affiche le chiffre à partir de cinq', () => {
    render(<Serie compte={suite(6)} />);
    expect(screen.getByText('6')).toBeInTheDocument();
  });

  it('porte une classe de cran qui grandit tous les dix', () => {
    const { container: cBas } = render(<Serie compte={suite(6)} />);
    const { container: cHaut } = render(<Serie compte={suite(22)} />);
    expect(cBas.querySelector('.serie')?.className)
      .not.toBe(cHaut.querySelector('.serie')?.className);
  });

  it('montre le dernier chiffre, brisé, quand la série vient de casser', () => {
    const douze = suite(12);
    const { container, rerender } = render(<Serie compte={douze} />);
    rerender(<Serie compte={compter(douze, VERDICT.MANQUEE)} />);

    const el = container.querySelector('.serie');
    expect(el?.className).toContain('serie--casse');
    expect(el?.textContent).toBe('12');
  });

  it('ne brise rien quand il n’y avait pas de série à briser', () => {
    const trois = suite(3);
    const { container, rerender } = render(<Serie compte={trois} />);
    rerender(<Serie compte={compter(trois, VERDICT.MANQUEE)} />);
    expect(container.firstChild).toBeNull();
  });
});
