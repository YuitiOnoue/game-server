import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  expect,
  test as base,
  type BrowserContext,
  type BrowserContextOptions,
} from '@playwright/test';

/**
 * `test` que falha se a página registrar erros no console ou exceções não tratadas.
 * Avisos conhecidos e inofensivos ficam na lista de ignorados.
 */
const IGNORED = [/Download the React DevTools/];

export type NewContext = (options?: BrowserContextOptions) => Promise<BrowserContext>;

export function observeContextErrors(
  context: BrowserContext,
  errors: string[],
  ignored: RegExp[],
): void {
  const record = (source: string, text: string) => {
    if (!ignored.some((pattern) => pattern.test(text))) errors.push(`[${source}] ${text}`);
  };
  context.on('weberror', (error) =>
    record(error.page()?.url() || 'página', `pageerror: ${error.error().message}`),
  );
  context.on('console', (message) => {
    if (message.type() === 'error') {
      record(
        message.page()?.url() || message.location().url || 'contexto',
        `console: ${message.text()}`,
      );
    }
  });
}

export const test = base.extend<{
  consoleErrors: string[];
  ignoredErrors: RegExp[];
  newContext: NewContext;
}>({
  /** Erros a mais que um arquivo aceita: `test.use({ ignoredErrors: [[/padrão/], { scope: 'test' }] })`. */
  ignoredErrors: [[], { option: true }],
  // WebKit (RF-15.2): o contexto padrão do Playwright é efêmero, como uma aba anônima, e nele o
  // OPFS do WebKit recusa o banco ("unknown transient reason"). No WebKit cada teste usa então
  // um perfil persistente novo, numa pasta própria: o banco continua começando vazio.
  context: async ({ context, browserName, playwright }, use, testInfo) => {
    if (browserName !== 'webkit') return use(context);
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL, serviceWorkers } =
      testInfo.project.use;
    // Pasta só com ASCII: o WebKit não aceita acento no caminho do perfil.
    const directory = mkdtempSync(join(tmpdir(), 'perfil-webkit-'));
    try {
      const persistent = await playwright.webkit.launchPersistentContext(directory, {
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        baseURL,
        serviceWorkers,
      });
      try {
        await use(persistent);
      } finally {
        await persistent.close();
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
  consoleErrors: [
    async ({ context, ignoredErrors }, use) => {
      const errors: string[] = [];
      observeContextErrors(context, errors, [...IGNORED, ...ignoredErrors]);
      await use(errors);
      expect(errors, 'Erros no console do navegador').toEqual([]);
    },
    { auto: true },
  ],
  newContext: async ({ browser, consoleErrors, ignoredErrors }, use) => {
    const contexts = new Set<BrowserContext>();
    try {
      await use(async (options) => {
        const context = await browser.newContext(options);
        contexts.add(context);
        context.once('close', () => contexts.delete(context));
        observeContextErrors(context, consoleErrors, [...IGNORED, ...ignoredErrors]);
        return context;
      });
    } finally {
      await Promise.all([...contexts].map((context) => context.close()));
    }
  },
});

export { expect };
