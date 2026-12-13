import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

test('mantém as cores nas linhas, no diálogo e no gráfico com nove jogadores (RF-05.14)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  await createSession(page, 'Noite', [
    'Ana',
    'Bruno',
    'Carla',
    'Duda',
    'Eva',
    'Felipe',
    'Gabi',
    'Hugo',
    'Iara',
  ]);
  await visibleText(page, 'Nova partida').click();
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();

  const blue = 'rgb(37, 125, 224)';
  await expect(visibleText(page, /^Ana$/).locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^Hugo$/).locator('..')).toHaveCSS(
    'border-left-color',
    'rgb(236, 70, 71)',
  );
  const iara = visibleText(page, /^Iara$/);
  await expect(iara).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(iara.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(iara.locator('..')).toHaveCSS('border-left-width', '4px');
  await page.getByRole('button', { name: 'Dar 1 ponto a Iara' }).click();

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const iaraAjuste = dialog.getByText('Iara', { exact: true });
  await iaraAjuste.scrollIntoViewIfNeeded();
  await expect(iaraAjuste).toBeInViewport();
  await expect(iaraAjuste.locator('..')).toHaveCSS('border-left-color', blue);
  await page.getByRole('button', { name: 'Confirmar e fechar' }).click();

  await page.getByRole('button', { name: 'Encerrar partida', exact: true }).click();
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(visibleText(page, /^1º Iara$/).locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^2º Ana$/).locator('..')).toHaveCSS('border-left-color', blue);
  await page.getByRole('button', { name: 'Ver evolução do placar' }).click();

  const lines = page.getByLabel(/^Gráfico da evolução do placar/).locator('polyline');
  await expect(lines).toHaveCount(8);
  await expect(lines.first()).toHaveCSS('stroke', blue);
  await expect(lines.last()).toHaveCSS('stroke', blue);
  await expect(lines.first()).toHaveCSS('stroke-dasharray', 'none');
  await expect(lines.last()).toHaveAttribute('stroke-dasharray', '3,3');
  await expect(
    visibleText(page, /^Iara$/)
      .locator('..')
      .locator('line'),
  ).toHaveAttribute('stroke-dasharray', '3,3');
});

test('mantém as cores dos times no tema escuro e no diálogo estreito (RF-05.14)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Duda']);
  await visibleText(page, 'Nova partida').click();
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('radio', { name: 'Por time' }).click();
  await page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' }).click();
  await page.getByRole('button', { name: 'Sortear times' }).click();
  await page.getByRole('button', { name: 'Sortear', exact: true }).click();
  await page.getByRole('button', { name: 'Voltar para Nova partida' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();

  const blue = 'rgb(51, 140, 237)';
  const orange = 'rgb(231, 102, 36)';
  const time1 = visibleText(page, /^Time 1$/);
  await expect(time1).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(time1.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^Time 2$/).locator('..')).toHaveCSS('border-left-color', orange);

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const time1Ajuste = dialog.getByText('Time 1', { exact: true });
  await expect(time1Ajuste).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(time1Ajuste.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(dialog.getByText('Time 2', { exact: true }).locator('..')).toHaveCSS(
    'border-left-color',
    orange,
  );
  await dialog.getByRole('button', { name: 'Aumentar ajuste de Time 2' }).click();
  await dialog.getByRole('button', { name: 'Confirmar e fechar' }).click();
  await expect(page.getByLabel(/^Pontos de Time 2: 1/)).toBeVisible();

  await page.getByRole('button', { name: 'Ver evolução do placar' }).click();
  const lines = page.getByLabel(/^Gráfico da evolução do placar/).locator('polyline');
  await expect(lines).toHaveCount(2);
  await expect(lines.first()).toHaveCSS('stroke', blue);
  await expect(lines.last()).toHaveCSS('stroke', orange);
});
