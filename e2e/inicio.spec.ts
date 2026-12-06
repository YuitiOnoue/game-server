import { expect, test } from './fixtures';

import appConfig from '../app.json';
import { openHome } from './helpers';

test('tela inicial mostra a versão do app (RNF-09)', async ({ page }) => {
  await openHome(page);
  // Na prévia web não há número de build: aparece só a versão do app.json.
  await expect(page.getByText(`v${appConfig.expo.version}`, { exact: true })).toBeVisible();
});
