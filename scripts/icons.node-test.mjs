import assert from 'node:assert/strict';
import test from 'node:test';

import { iconNamesIn } from './lib/icons.mjs';

const GLYPHS = { check: 1, 'chart-pie': 2, close: 3, 'eye-off': 4 };

test('acha os ícones em qualquer tipo de aspas', () => {
  const source = `<Icon name="check" />; icon={open ? 'eye-off' : \`close\`}; { roleta: 'chart-pie' }`;
  assert.deepEqual([...iconNamesIn(source, GLYPHS)].sort(), [
    'chart-pie',
    'check',
    'close',
    'eye-off',
  ]);
});

test('ignora texto que não é ícone e propriedades herdadas', () => {
  assert.equal(iconNamesIn(`'constructor' 'outro' check`, GLYPHS).size, 0);
});
