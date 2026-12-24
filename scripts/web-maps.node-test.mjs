import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compactMap, KEPT_VERSIONS, versionsToKeep } from './lib/web-maps.mjs';

test('guarda por módulo só a linha, o arquivo e o mapeamento', () => {
  const section = (line, sources, mappings) => ({
    offset: { line, column: 0 },
    map: { version: 3, sources, sourcesContent: ['segredo'], names: ['x'], mappings },
  });
  const map = { sections: [section(0, [], ''), section(3, ['/src/a.ts'], 'AAAA')] };
  assert.deepEqual(compactMap(map), [[3, 'src/a.ts', 'AAAA']]);
});

test('avisa se o Metro mudar o formato do mapa', () => {
  assert.throws(() => compactMap({ mappings: 'AAAA' }), /mudou o formato/);
});

test('mantém a versão atual e as anteriores, sem repetir nem aceitar nomes estranhos', () => {
  assert.deepEqual(versionsToKeep('0.3.0', ['0.3.0', '0.2.0', '../x', 7]), ['0.3.0', '0.2.0']);
  assert.deepEqual(versionsToKeep('0.3.0', { a: 1 }), ['0.3.0']);
  const many = Array.from({ length: 20 }, (_, i) => `0.2.${i}`);
  assert.equal(versionsToKeep('0.3.0', many).length, KEPT_VERSIONS);
});
