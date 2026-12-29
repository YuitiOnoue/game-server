import { DEFAULT_PRESET_CONFIG, encodePresetShare } from '../domain/preset';
import type { TableConfig } from '../domain/table';
import { createQrSymbol } from './qr-symbol';

it('RF-21 · usa a capacidade dos segmentos escolhidos para o QR de um preset', () => {
  const table: TableConfig = {
    score: true,
    components: Array.from({ length: 14 }, (_, i) => ({
      kind: 'counter',
      id: 'c' + (i + 1),
      name: 'A'.repeat(16) + i,
      scope: 'player',
      initial: 0,
      step: 1,
      min: 0,
      max: 9999,
      sum: false,
      reset: false,
    })),
  };
  const text = encodePresetShare('FODINHA DA TURMA DO BARALHO', {
    ...DEFAULT_PRESET_CONFIG,
    match: { ...DEFAULT_PRESET_CONFIG.match, table },
  });
  expect(text.length).toBeGreaterThan(2331);
  expect(createQrSymbol(text, 'M')?.version).toBe(40);
  expect(createQrSymbol(text + 'x'.repeat(100), 'M')).toBeNull();
});
