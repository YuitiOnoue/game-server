import { appInfo } from './app-info';
import { enderecoSala } from '@/constants/online';
import { buildFeedback } from '@/domain/feedback';

const TIMEOUT_MS = 15_000;

/** `limite`: muitos envios seguidos ou no dia. `falha`: sem internet ou servidor fora do ar. */
export type FeedbackResult = 'enviado' | 'limite' | 'falha';

/** Envia o feedback ao Worker (RF-20). Nunca lança. */
export async function sendFeedback(text: string, contact: string): Promise<FeedbackResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${enderecoSala()}/api/feedback`, {
      method: 'POST',
      body: JSON.stringify(buildFeedback(text, contact, appInfo())),
      signal: controller.signal,
    });
    if (response.status === 204) return 'enviado';
    return response.status === 429 ? 'limite' : 'falha';
  } catch {
    return 'falha';
  } finally {
    clearTimeout(timeout);
  }
}
