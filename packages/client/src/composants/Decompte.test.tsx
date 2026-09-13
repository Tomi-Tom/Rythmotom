import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Decompte } from './Decompte.js';

describe('le décompte', () => {
  it('affiche le battement courant, à l’envers (4, 3, 2, 1)', () => {
    render(<Decompte battement={2} total={4} />);
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('ne s’affiche plus une fois le dernier battement passé', () => {
    const { container } = render(<Decompte battement={4} total={4} />);
    expect(container.firstChild).toBeNull();
  });
});
