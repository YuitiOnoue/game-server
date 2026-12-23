import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const index = 'docs/requisitos/README.md';

function run(t, mutate = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'check-docs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const folder of ['scripts/web', 'worker', 'src', 'e2e', 'docs/requisitos/funcionalidades']) {
    mkdirSync(join(dir, folder), { recursive: true });
  }
  cpSync(new URL('./check-docs.mjs', import.meta.url), join(dir, 'scripts/check-docs.mjs'));
  writeFileSync(
    join(dir, index),
    [
      '## Registro de IDs',
      '',
      '| ID | Nome | Arquivo | Fase | Status |',
      '| --- | --- | --- | --- | --- |',
      '| RF-01 a RF-02 | Geral | [a](funcionalidades/a.md) | — | — |',
      '| RF-01 | Um | [a](funcionalidades/a.md#rf-01) | — | Concluído |',
      '| RF-03 | Outro | [b](funcionalidades/b.md#rf-03) | — | Concluído |',
    ].join('\n'),
  );
  writeFileSync(join(dir, 'docs/requisitos/funcionalidades/a.md'), '## RF-01\n\n## RF-02\n');
  writeFileSync(join(dir, 'docs/requisitos/funcionalidades/b.md'), '## RF-03\n');
  mutate(dir);
  return spawnSync(process.execPath, [join(dir, 'scripts/check-docs.mjs')], { encoding: 'utf8' });
}

test('aceita uma faixa com linha individual e links ancorados', (t) => {
  const result = run(t);
  assert.equal(result.status, 0, result.stderr);
});

test('aceita um caminho relativo codificado com âncora', (t) => {
  const result = run(t, (dir) => {
    const file = join(dir, index);
    writeFileSync(file, readFileSync(file, 'utf8').replace('a.md#rf-01', '%61.md#rf-01'));
  });
  assert.equal(result.status, 0, result.stderr);
});

for (const file of ['worker/sala.ts', 'scripts/web/sw.js']) {
  test(`acusa ID inexistente em ${file}`, (t) => {
    const result = run(t, (dir) => writeFileSync(join(dir, file), '// RF-99.999'));
    assert.equal(result.status, 1, result.stderr);
    assert.ok(result.stderr.includes(file));
    assert.match(result.stderr, /RF-99\.999/);
  });
}

for (const spaces of [0, 1, 3]) {
  test(`acusa as duas posições de uma linha duplicada com recuo de ${spaces}`, (t) => {
    const result = run(t, (dir) => {
      const file = join(dir, index);
      const text = readFileSync(file, 'utf8');
      writeFileSync(file, text + '\n' + ' '.repeat(spaces) + text.split('\n')[5]);
    });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /linha 8: RF-01 repete a linha 6/);
  });
}

test('acusa link válido que aponta para a definição de outro requisito', (t) => {
  const result = run(t, (dir) => {
    const file = join(dir, index);
    writeFileSync(file, readFileSync(file, 'utf8').replace('a.md#rf-01', 'b.md#rf-03'));
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(
    result.stderr,
    /linha 6: RF-01 está definido em docs\/requisitos\/funcionalidades\/a.md/,
  );
});
