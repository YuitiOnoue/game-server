import { expect, test as base } from '@playwright/test';

/**
 * `test` que falha se a página registrar erros no console ou exceções não tratadas.
 * Avisos conhecidos e inofensivos ficam na lista de ignorados.
 */
const IGNORED = [/Download the React DevTools/];

export const test = base.extend<{ consoleErrors: string[] }>({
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
