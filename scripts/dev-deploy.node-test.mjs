import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { prepareDevDeploy } from './lib/dev-deploy.mjs';

const site = 'https://dev.example';
const api = 'https://api.cloudflare.com/client/v4/accounts/conta/workers';
const deploymentsUrl = `${api}/scripts/dev/deployments?max_items=1`;
const versionUrl = `${api}/workers/dev/versions/ativa`;
const manifest = '/mapas/lista.json';
const map = { 'entry-anterior.js': [[0, 'src/app/index.tsx', 'AAAA']] };
const success = (result) => Response.json({ success: true, result });
const deployment = success({
  deployments: [{ versions: [{ version_id: 'ativa', percentage: 100 }] }],
});
const version = (build) =>
  success({ bindings: [{ name: 'DEV_BUILD', type: 'plain_text', text: build }] });

function setup(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'publicar-dev-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '-q');
  const commit = (message) => {
    git(
      '-c',
      'user.name=Teste',
      '-c',
      'user.email=teste@example.test',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      message,
      '--allow-empty',
    );
    return `dev-${git('rev-parse', 'HEAD')}`;
  };
  const morning = commit('manhã');
  const afternoon = commit('tarde');

  const dist = join(cwd, 'dist');
  const maps = join(dist, 'mapas');
  mkdirSync(maps, { recursive: true });
  const localBuild = (build) => writeFileSync(join(maps, 'lista.json'), JSON.stringify([build]));
  localBuild(afternoon);
  const localMap = (name) => JSON.parse(readFileSync(join(maps, name), 'utf8'));
  const prepare = (fetchMock) =>
    prepareDevDeploy({
      cwd,
      dist,
      site,
      workerName: 'dev',
      accountId: 'conta',
      apiToken: 'token-ficticio',
      retryDelay: 0,
      request: (url, options) => {
        // O token só acompanha requisições à API da Cloudflare, nunca downloads do site.
        assert.equal(
          options.headers?.Authorization,
          url.startsWith(api) ? 'Bearer token-ficticio' : undefined,
        );
        return fetchMock(url);
      },
    });

  return { morning, afternoon, maps, localBuild, localMap, prepare };
}

test('permite o primeiro deploy só com a confirmação da API da Cloudflare', async (t) => {
  const { afternoon, prepare, localMap } = setup(t);
  const result = await prepare((url) => {
    assert.equal(url, deploymentsUrl);
    return Response.json({ success: false, errors: [{ code: 10007 }] }, { status: 404 });
  });
  assert.deepEqual(result, { build: afternoon, publish: true });
  assert.deepEqual(localMap('lista.json'), [afternoon]);
});

test('erro de autorização ou 404 sem código do Worker não vira primeiro deploy', async (t) => {
  const { prepare } = setup(t);
  for (const status of [403, 404]) {
    await assert.rejects(
      prepare(() => Response.json({ success: false, errors: [{ code: 10000 }] }, { status })),
      /Falha ao consultar scripts\/dev\/deployments/,
    );
  }
});

test('repete o download, conserva o mapa antigo e atualiza o índice', async (t) => {
  const { afternoon, morning, prepare, localMap } = setup(t);
  let attempts = 0;
  const result = await prepare((url) => {
    if (url === deploymentsUrl) return deployment.clone();
    if (url === versionUrl) return version(morning);
    if (url === `${site}${manifest}`) return Response.json([morning]);
    assert.equal(url, `${site}/mapas/${morning}.json`);
    if (++attempts === 1) return new Response(null, { status: 503 });
    return Response.json(map);
  });
  assert.equal(attempts, 2);
  assert.deepEqual(result, { build: afternoon, publish: true });
  assert.deepEqual(localMap('lista.json'), [afternoon, morning]);
  assert.deepEqual(localMap(`${morning}.json`), map);
});

test('falha sem trocar o índice se um mapa anterior continuar indisponível', async (t) => {
  const { afternoon, morning, maps, prepare, localMap } = setup(t);
  const older = `dev-${'a'.repeat(40)}`;
  let attempts = 0;
  await assert.rejects(
    prepare((url) => {
      if (url === deploymentsUrl) return deployment.clone();
      if (url === versionUrl) return version(morning);
      if (url === `${site}${manifest}`) return Response.json([morning, older]);
      if (url === `${site}/mapas/${older}.json`) return Response.json(map);
      assert.equal(url, `${site}/mapas/${morning}.json`);
      attempts++;
      return new Response(null, { status: 503 });
    }),
    /Não foi possível baixar.*HTTP 503/,
  );
  assert.equal(attempts, 3);
  assert.deepEqual(localMap('lista.json'), [afternoon]);
  assert.deepEqual(readdirSync(maps), ['lista.json']);
});

test('pula o deploy de um commit antigo mesmo se o site público estiver desatualizado', async (t) => {
  const { afternoon, morning, localBuild, prepare } = setup(t);
  localBuild(morning);
  const result = await prepare((url) => {
    if (url === deploymentsUrl) return deployment.clone();
    assert.equal(url, versionUrl);
    return version(afternoon);
  });
  assert.deepEqual(result, { build: morning, publish: false });
});

test('bloqueia a publicação se o índice público não corresponder à versão ativa', async (t) => {
  const { afternoon, morning, prepare } = setup(t);
  await assert.rejects(
    prepare((url) => {
      if (url === deploymentsUrl) return deployment.clone();
      if (url === versionUrl) return version(afternoon);
      assert.equal(url, `${site}${manifest}`);
      return Response.json([morning]);
    }),
    /lista.json publicado em DEV está incompleto ou desatualizado/,
  );
});

test('reexecutar o mesmo commit mantém os mapas dos builds anteriores', async (t) => {
  const { afternoon, morning, prepare, localMap } = setup(t);
  const result = await prepare((url) => {
    if (url === deploymentsUrl) return deployment.clone();
    if (url === versionUrl) return version(afternoon);
    if (url === `${site}${manifest}`) return Response.json([afternoon, morning]);
    assert.equal(url, `${site}/mapas/${morning}.json`);
    return Response.json(map);
  });
  assert.deepEqual(result, { build: afternoon, publish: true });
  assert.deepEqual(localMap('lista.json'), [afternoon, morning]);
});
