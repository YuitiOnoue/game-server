import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test as base } from '@playwright/test';

/**
 * `test` que falha se a página registrar erros no console ou exceções não tratadas.
 * Avisos conhecidos e inofensivos ficam na lista de ignorados.
 */
const IGNORED = [/Download the React DevTools/];

export const test = base.extend<{ consoleErrors: string[] }>({
  // WebKit (RF-15.2): o contexto padrão do Playwright é efêmero, como uma aba anônima, e nele o
  // OPFS do WebKit recusa o banco ("unknown transient reason"). No WebKit cada teste usa então
  // um perfil persistente novo, numa pasta própria: o banco continua começando vazio.
  context: async ({ context, browserName, playwright }, use, testInfo) => {
    if (browserName !== 'webkit') return use(context);
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL } =
      testInfo.project.use;
    const persistent = await playwright.webkit.launchPersistentContext(
      // Pasta só com ASCII: o WebKit não aceita acento no caminho do perfil.
      mkdtempSync(join(tmpdir(), 'perfil-webkit-')),
      { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL },
    );
    await use(persistent);
    await persistent.close();
  },
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (!IGNORED.some((pattern) => pattern.test(text))) errors.push(`console: ${text}`);
      });
      await use(errors);
      expect(errors, 'Erros no console do navegador').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
