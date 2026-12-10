/**
 * Aviso no iPhone (RF-15.7): o Safari pode apagar os dados de um site que fica semanas sem ser
 * aberto, mas não apaga os de uma página adicionada à Tela de Início. Regras em TypeScript puro,
 * sem acessar o navegador: quem chama passa o que leu dele.
 */

export type BrowserInfo = {
  userAgent: string;
  /** `navigator.maxTouchPoints`: o iPad se apresenta como Mac, mas tem tela de toque. */
  maxTouchPoints: number;
  /** A página já abre instalada, pela Tela de Início (`display-mode: standalone`). */
  standalone: boolean;
};

/** Safari do iPhone ou do iPad. Chrome e Firefox no iOS também usam o motor do Safari. */
export function isAppleMobile({ userAgent, maxTouchPoints }: BrowserInfo): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/** Mostrar o aviso: aparelho da Apple, página ainda não instalada e aviso nunca dispensado. */
export function shouldSuggestInstall(browser: BrowserInfo, dismissed: boolean): boolean {
  return !dismissed && !browser.standalone && isAppleMobile(browser);
}
