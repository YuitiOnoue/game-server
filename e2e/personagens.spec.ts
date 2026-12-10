import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Duda'];

test.describe('Sortear personagens (RF-16)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Valorant', PLAYERS);
  });

  test('cria a lista, pede quem falta e sorteia sem repetir', async ({ page }) => {
    await visibleText(page, 'Sortear personagens').click();
    await page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }).click();

    // RF-16.4: a lista nova já vem com uma linha para cada jogador da sessão.
    const text = page.getByLabel('Personagens de cada jogador').filter({ visible: true });
    await expect(text).toHaveValue('Ana; \nBruno; \nCarla; \nDuda; ');
    await page.getByLabel('Nome da lista').filter({ visible: true }).fill('Valorant');
    await text.fill('Ana; 8; jett, sage\nbruno; jett\nCarla; omen, sage, jett');
    await expect(visibleText(page, 'Prévia: 3 jogadores · 3 personagens')).toBeVisible();
    await page.getByRole('button', { name: 'Criar lista' }).click();

    // Duda não está na lista: o sorteio avisa e pede para informar.
    await expect(visibleText(page, /Sem personagens na lista: Duda/)).toBeVisible();
    await page
      .getByRole('button', { name: 'Sortear personagens' })
      .filter({ visible: true })
      .click();
    await expect(page.getByRole('alert').filter({ visible: true })).toContainText('Duda');

    await page.getByRole('button', { name: 'Informar na lista' }).click();
    await expect(
      page.getByLabel('Personagens de cada jogador').filter({ visible: true }),
    ).toHaveValue('Ana; 8; jett, sage\nbruno; jett\nCarla; omen, sage, jett\nDuda; ');
    await page
      .getByLabel('Personagens de cada jogador')
      .filter({ visible: true })
      .fill('Ana; 8; jett, sage\nbruno; jett\nCarla; omen, sage, jett\nDuda; omen, sage, jett');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    // Sem sorteio de times, a regra padrão é "Ninguém repete".
    await expect(page.getByRole('radio', { name: 'Ninguém repete' })).toBeChecked();
    await page
      .getByRole('button', { name: 'Sortear personagens' })
      .filter({ visible: true })
      .click();
    const result = page.getByLabel('Personagens sorteados').filter({ visible: true });
    await expect(result).toBeVisible();
    await expect(page.getByLabel('Bruno: jett')).toBeVisible();
    const labels = await Promise.all(
      PLAYERS.map((name) =>
        page
          .getByLabel(new RegExp(`^${name}: `))
          .filter({ visible: true })
          .getAttribute('aria-label'),
      ),
    );
    // Três personagens para quatro jogadores: só um repete, e os três aparecem.
    expect(labels.filter((label) => label!.endsWith(', repetido'))).toHaveLength(1);
    expect(
      new Set(labels.map((label) => label!.split(': ')[1].replace(', repetido', ''))).size,
    ).toBe(3);
    // Quatro jogadores e três personagens: alguém tem que repetir.
    await expect(visibleText(page, /Não deu para evitar a repetição/)).toBeVisible();

    await page.getByRole('button', { name: 'Sortear de novo' }).click();
    await expect(page.getByLabel('Bruno: jett')).toBeVisible();

    // A lista recém-criada volta já escolhida no sorteio.
    await page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }).click();
    await page.getByLabel('Nome da lista').filter({ visible: true }).fill('Overwatch');
    await page
      .getByLabel('Personagens de cada jogador')
      .filter({ visible: true })
      .fill('Ana; mercy\nBruno; mercy\nCarla; mercy\nDuda; mercy');
    await page.getByRole('button', { name: 'Criar lista' }).click();
    await expect(page.getByRole('radio', { name: 'Overwatch' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Valorant' })).not.toBeChecked();
    await expect(visibleText(page, 'Ana · 1 personagem')).toBeVisible();
  });

  test('pergunta antes de sair da lista com mudança não salva (RF-16.1)', async ({ page }) => {
    await visibleText(page, 'Sortear personagens').click();
    await page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }).click();
    const name = page.getByLabel('Nome da lista').filter({ visible: true });
    await expect(name).toBeVisible();
    // Sem mudança, sai sem perguntar.
    await page.goBack();
    await expect(
      page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }).click();
    await name.fill('Valorant');
    await page.goBack();
    await expect(visibleText(page, 'Descartar alterações?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).filter({ visible: true }).click();
    await expect(name).toHaveValue('Valorant');
    await page.goBack();
    await page.getByRole('button', { name: 'Descartar' }).filter({ visible: true }).click();
    await expect(
      page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }),
    ).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Valorant' })).toHaveCount(0);
  });

  test('níveis da lista liberam o ranqueado em Sortear times (RF-02.3.5)', async ({ page }) => {
    await visibleText(page, 'Sortear times').click();
    await expect(page.getByRole('radio', { name: 'Aleatório' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Ranqueado' })).toHaveCount(0);
    await page.goBack();

    await visibleText(page, 'Sortear personagens').click();
    await page.getByRole('button', { name: 'Nova lista' }).filter({ visible: true }).click();
    await page.getByLabel('Nome da lista').filter({ visible: true }).fill('Valorant');
    await page
      .getByLabel('Personagens de cada jogador')
      .filter({ visible: true })
      .fill('Ana; 10; jett\nBruno; 9; jett\nCarla; 2; jett\nDuda; 1; jett');
    await page.getByRole('button', { name: 'Criar lista' }).click();
    await expect(page.getByRole('radio', { name: 'Ninguém repete' })).toBeVisible();
    await page.goBack();

    await visibleText(page, 'Sortear times').click();
    await page.getByRole('radio', { name: 'Ranqueado' }).click();
    await expect(visibleText(page, /Ana 10 · Bruno 9 · Carla 2 · Duda 1/)).toBeVisible();
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();
    await expect(visibleText(page, 'Voltar ao menu')).toBeVisible();
    const team1 = await page
      .getByLabel(/^Time 1: /)
      .filter({ visible: true })
      .getAttribute('aria-label');
    // Ana e Bruno (os mais fortes) ficam em times diferentes.
    expect(team1!.includes('Ana')).not.toBe(team1!.includes('Bruno'));
  });
});
