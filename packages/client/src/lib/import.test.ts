import { describe, expect, it } from 'vitest';

import { MESSAGE_PAS_UN_SON, libelleAvancement, refusDeDuree } from './import.js';

describe('les messages de l’import', () => {
  it('un fichier qui n’est pas un son : un message en français, sans le texte du navigateur', () => {
    expect(MESSAGE_PAS_UN_SON).toMatch(/^Ce fichier n’est pas un son que ce navigateur sait lire/);
    expect(MESSAGE_PAS_UN_SON).not.toMatch(/Unable|decode/i);
  });
  it('un fichier trop long : l’unité est dite, et la promesse est juste', () => {
    const m = refusDeDuree(13 * 60);
    expect(m).toContain('13 minutes');
    expect(m).toContain('12 minutes');
    expect(m).toContain('plusieurs minutes');
  });
  it('l’avancement porte un pourcentage pendant l’analyse', () => {
    expect(libelleAvancement('lecture du spectre', 0.42)).toBe('lecture du spectre · 42 %');
    expect(libelleAvancement('décodage')).toBe('décodage');
    expect(libelleAvancement('fin', 1.4)).toBe('fin · 100 %');
  });
});
