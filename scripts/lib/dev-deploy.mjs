// RF-15.10 e RNF-13: confere o Worker publicado antes de preparar os mapas do próximo build.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { MAPS_DIR, MAPS_LIST, isDevBuild, versionsToKeep } from './web-maps.mjs';

async function retry(operation, retryDelay) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === 3) throw error;
      await wait(retryDelay * attempt);
    }
  }
}

function isAncestor(ancestor, descendant, cwd) {
  const result = spawnSync('git', ['merge-base', '--is-ancestor', ancestor, descendant], { cwd });
  if (result.error) throw result.error;
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`O Git não conseguiu comparar os commits ${ancestor} e ${descendant}.`);
}

/** Retorna a chave do mapa do build e se ele pode ser publicado. */
export async function prepareDevDeploy({
  dist,
  site,
  accountId,
  apiToken,
  workerName,
  cwd = process.cwd(),
  request = fetch,
  retryDelay = 500,
}) {
  if (!accountId || !apiToken) throw new Error('Faltam as credenciais do deploy na Cloudflare.');
  const mapsDir = join(dist, MAPS_DIR);
  const listPath = join(mapsDir, MAPS_LIST);
  const [build] = JSON.parse(readFileSync(listPath, 'utf8'));
  if (!isDevBuild(build)) throw new Error('O export não identificou o build de DEV.');

  const workersApi = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/workers`;
  const worker = encodeURIComponent(workerName);
  async function cloudflare(path, allowMissingWorker = false) {
    return retry(async () => {
      const response = await request(`${workersApi}/${path}`, {
        headers: { Authorization: `Bearer ${apiToken}` },
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      const payload = await response.json();
      if (
        allowMissingWorker &&
        response.status === 404 &&
        payload.success === false &&
        payload.errors?.some(({ code }) => code === 10007 || code === 10090)
      ) {
        return null;
      }
      if (!response.ok || payload.success !== true || !payload.result) {
        throw new Error(`Falha ao consultar ${path} na Cloudflare (HTTP ${response.status}).`);
      }
      return payload.result;
    }, retryDelay);
  }

  const history = await cloudflare(`scripts/${worker}/deployments?max_items=1`, true);
  if (
    history === null ||
    (Array.isArray(history.deployments) && history.deployments.length === 0)
  ) {
    console.log('O Worker de DEV ainda não tem um deploy.');
    return { build, publish: true };
  }
  const versions = history.deployments?.[0]?.versions;
  if (versions?.length !== 1 || versions[0].percentage !== 100 || !versions[0].version_id) {
    throw new Error('Não foi possível identificar uma única versão ativa do Worker de DEV.');
  }
  const { bindings } = await cloudflare(
    `workers/${worker}/versions/${encodeURIComponent(versions[0].version_id)}`,
  );
  const publishedBuild = bindings?.find(
    ({ name, type }) => name === 'DEV_BUILD' && type === 'plain_text',
  )?.text;
  if (!isDevBuild(publishedBuild)) {
    throw new Error('A versão ativa do Worker de DEV não identifica o commit publicado.');
  }

  const candidate = build.slice(4);
  const publishedCommit = publishedBuild.slice(4);
  if (candidate !== publishedCommit && isAncestor(candidate, publishedCommit, cwd)) {
    console.log(`Deploy ignorado: ${publishedCommit} já está publicado em DEV.`);
    return { build, publish: false };
  }
  if (candidate !== publishedCommit && !isAncestor(publishedCommit, candidate, cwd)) {
    throw new Error('O commit ativo de DEV não faz parte do histórico do commit candidato.');
  }

  async function download(name, check) {
    return retry(async () => {
      const response = await request(`${site}/${MAPS_DIR}/${name}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok)
        throw new Error(`Não foi possível baixar ${name} (HTTP ${response.status}).`);
      const json = await response.json();
      if (!check(json))
        throw new Error(`O arquivo ${name} publicado em DEV está incompleto ou desatualizado.`);
      return json;
    }, retryDelay);
  }

  const published = await download(
    MAPS_LIST,
    (list) => Array.isArray(list) && list[0] === publishedBuild && list.every(isDevBuild),
  );
  const kept = versionsToKeep(build, published);
  const previous = await Promise.all(
    kept.slice(1).map(async (key) => {
      const name = `${key}.json`;
      const map = await download(
        name,
        (value) =>
          value &&
          typeof value === 'object' &&
          !Array.isArray(value) &&
          Object.keys(value).length > 0,
      );
      return [name, map];
    }),
  );
  for (const [name, map] of previous) {
    writeFileSync(join(mapsDir, name), JSON.stringify(map));
  }
  writeFileSync(listPath, JSON.stringify(kept));
  console.log(`Mapas preparados para DEV: ${kept.join(', ')}.`);
  return { build, publish: true };
}
