import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Frise } from './Frise.js';

describe('la frise des ratés', () => {
  it('place chaque raté à sa position dans le morceau', () => {
    const { container } = render(<Frise ratees={[30, 90]} duree={120} />);
    const trous = [...container.querySelectorAll<HTMLElement>('.frise__trou')];
    expect(trous.map((t) => t.style.left)).toEqual(['25%', '75%']);
  });

  it('annonce le compte et la durée à qui ne la voit pas', () => {
    render(<Frise ratees={[4]} duree={65} />);
    expect(screen.getByRole('img', { name: '1 note ratée sur 1 min 05 de morceau' }))
      .toBeInTheDocument();
  });

  it('reste affichée, et vide, quand rien n’a été raté', () => {
    const { container } = render(<Frise ratees={[]} duree={60} />);
    expect(container.querySelectorAll('.frise__trou')).toHaveLength(0);
    expect(screen.getByText(/aucun trou/)).toBeInTheDocument();
  });

  it('ne s’affiche pas sans durée : il n’y a rien à situer', () => {
    const { container } = render(<Frise ratees={[1]} duree={0} />);
    expect(container.firstChild).toBeNull();
  });
});
