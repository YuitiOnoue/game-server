/**
 * Feedback enviado pelo app (RF-20). TypeScript puro, usado pelo app (para montar) e pelo Worker
 * (que confere o formato, sem confiar no envio). Ao contrário dos erros (RNF-13), o texto é o que
 * a pessoa escreveu e escolheu mandar: nada é retirado dele.
 */

export const MAX_FEEDBACK_TEXT = 2000;
export const MAX_FEEDBACK_CONTACT = 100;

/** De onde veio: versão do app, plataforma e sistema ou navegador. */
export type AppInfo = { version: string; platform: string; system: string };

export type Feedback = AppInfo & {
  text: string;
  /** Como responder à pessoa; vazio quando ela não quis informar. */
  contact: string;
};

const MAX_SYSTEM = 200;

/** Uma linha só, sem caracteres de controle. */
function oneLine(text: string, max: number): string {
  return text
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Mantém as quebras de linha e tira os outros caracteres de controle. */
function cleanText(text: string): string {
  return text
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]+/g, ' ')
    .trim()
    .slice(0, MAX_FEEDBACK_TEXT);
}

export function buildFeedback(text: string, contact: string, app: AppInfo): Feedback {
  return {
    text: cleanText(text),
    contact: oneLine(contact, MAX_FEEDBACK_CONTACT),
    version: app.version,
    platform: app.platform,
    system: oneLine(app.system, MAX_SYSTEM),
  };
}

/** Lê um envio de fora: `null` se não tiver o formato ou se o texto estiver vazio. */
export function parseFeedback(value: unknown): Feedback | null {
  if (typeof value !== 'object' || value === null) return null;
  const { text, contact, version, platform, system } = value as Record<string, unknown>;
  if (
    typeof text !== 'string' ||
    typeof contact !== 'string' ||
    typeof version !== 'string' ||
    !/^\d{1,6}\.\d{1,6}\.\d{1,6}(\+\d{1,9})?$/.test(version) ||
    (platform !== 'web' && platform !== 'android' && platform !== 'ios') ||
    typeof system !== 'string'
  ) {
    return null;
  }
  const feedback = buildFeedback(text, contact, { version, platform, system });
  return feedback.text === '' ? null : feedback;
}
