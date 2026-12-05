import {
  copyName,
  DEFAULT_PRESET_CONFIG,
  EXAMPLE_PRESETS,
  normalizePresetConfig,
  presetForGame,
  validatePresetName,
} from './preset';
import { DEFAULT_WEIGHTS, gameKey } from './ranking';

describe('presets (RF-10)', () => {
  const existing = [
    { id: 1, name: 'Truco' },
    { id: 2, name: 'Mímica' },
  ];

  it('exige nome e não aceita nome repetido, sem contar maiúsculas e acentos', () => {
    expect(validatePresetName('  ', existing)).toBe('empty');
    expect(validatePresetName('mimica', existing)).toBe('duplicate');
    expect(validatePresetName('Mímica', existing, 2)).toBeNull();
    expect(validatePresetName('Copas', existing)).toBeNull();
  });

  it('dá à cópia o próximo número livre (RF-10.3, RF-10.7)', () => {
    expect(copyName('Truco', ['Truco'])).toBe('Truco (2)');
    expect(copyName('Truco', ['Truco', 'Truco (2)'])).toBe('Truco (3)');
    expect(copyName('Truco (2)', ['Truco', 'Truco (2)'])).toBe('Truco (3)');
    expect(copyName('Uno', ['Truco'])).toBe('Uno');
  });

  it('completa configurações antigas com os valores padrão', () => {
    expect(normalizePresetConfig(null)).toEqual({
      ...DEFAULT_PRESET_CONFIG,
      match: { ...DEFAULT_PRESET_CONFIG.match, shortcuts: [] },
    });
    const partial = normalizePresetConfig({
      match: { turnUnit: 'team' } as never,
      weights: { wins: 7 } as never,
    });
    expect(partial.match.turnUnit).toBe('team');
    expect(partial.match.scoring.by).toBe('player');
    expect(partial.weights).toEqual({ ...DEFAULT_WEIGHTS, wins: 3 });
  });

  it('descarta atalhos desconhecidos', () => {
    const config = normalizePresetConfig({
      match: { ...DEFAULT_PRESET_CONFIG.match, shortcuts: ['dados', 'xadrez' as never] },
    });
    expect(config.match.shortcuts).toEqual(['dados']);
  });

  it('acha o preset do jogo pelo nome (pesos do ranking)', () => {
    expect(presetForGame(existing, gameKey('MIMICA'))?.id).toBe(2);
    expect(presetForGame(existing, 'uno')).toBeUndefined();
  });

  it('presets de exemplo já estão no formato completo (RF-10.6)', () => {
    for (const example of EXAMPLE_PRESETS) {
      expect(normalizePresetConfig(example.config)).toEqual(example.config);
    }
    expect(EXAMPLE_PRESETS.map((p) => p.name)).toEqual([
      'Truco',
      'Tranca',
      'Copas',
      'Mímica',
      'Partida livre',
    ]);
  });
});
