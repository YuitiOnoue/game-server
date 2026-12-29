import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

import { expect, test } from './fixtures';

import appConfig from '../app.json';
import { createSession, openHome, visibleText } from './helpers';

test('mostra a versão e abre as Novidades ao tocar; não abre sozinha na primeira vez (RNF-09, RNF-10)', async ({
  page,
}) => {
  await openHome(page);
  if (process.env.E2E_WEB_DEV !== '1') {
    await expect(page.getByRole('link', { name: /^DEV ·/ })).toHaveCount(0);
  }
  // O rodapé mostra a versão (RNF-09); na versão web não há número de build.
  await expect(page.getByText(`v${appConfig.expo.version}`, { exact: true })).toBeVisible();
  // Primeira instalação: a tela Novidades não abre sozinha.
  await expect(page.getByRole('button', { name: 'Nova sessão' })).toBeVisible();
  await expect(page.getByText('Novo', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: /^Novidades da versão/ }).click();
  await expect(visibleText(page, `v${appConfig.expo.version}`).first()).toBeVisible();
  await expect(visibleText(page, 'v0.5.0')).toBeVisible();
  await expect(visibleText(page, 'Novo jogo: Fodinha, com vidas e apostas.')).toBeVisible();

  // Depois de usar o app, abrir de novo a mesma versão não mostra as Novidades.
  await page.goto('/');
  await createSession(page, 'Noite', ['Ana']);
  await openHome(page);
  await expect(page.getByRole('button', { name: /^Novidades da versão/ })).toBeVisible();
  await expect(visibleText(page, 'Novo jogo: Fodinha, com vidas e apostas.')).toHaveCount(0);
});

test('a faixa de DEV leva ao commit e às novidades do build (RF-15.10)', async ({ page }) => {
  test.skip(process.env.E2E_WEB_DEV !== '1', 'Este teste usa o export de DEV.');
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const shortCommit = commit.slice(0, 7);
  const fragment = readdirSync('.changes').find(
    (name) => name.endsWith('.md') && name !== 'README.md',
  );
  const item = fragment
    ? (/^- (.+)$/m.exec(readFileSync(`.changes/${fragment}`, 'utf8'))?.[1].trim() ?? '')
    : 'Todas as novidades deste build estão no histórico abaixo.';
  expect(item).not.toBe('');

  await openHome(page);
  await page.getByRole('link', { name: `DEV · ${shortCommit} · Novidades` }).click();
  await expect(page).toHaveURL(/\/novidades$/);
  await expect(page.getByText('Mudanças em DEV', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: `Commit ${shortCommit} no GitHub` })).toHaveAttribute(
    'href',
    `https://github.com/YuitiOnoue/game-server/commit/${commit}`,
  );
  await expect(page.getByText(item, { exact: true }).first()).toBeVisible();
  await expect(visibleText(page, `v${appConfig.expo.version}`).first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Nova sessão' })).toBeVisible();
});
