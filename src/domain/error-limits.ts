/** Limites diários do registro de erros contra spam (RNF-13). TypeScript puro, usado no Worker. */

/** Erros diferentes por dia: um ataque não enche a lista nem empurra os antigos para fora. */
export const MAX_NEW_PER_DAY = 50;
/** Envios por dia, somando os repetidos: protege a cota de gravação do plano grátis. */
export const MAX_REPORTS_PER_DAY = 2000;

export type DayCount = { day: number; reports: number; fresh: number; dropped: number };

/**
 * Conta um envio e diz se ele é aceito. Um erro já conhecido continua somando mesmo com o limite
 * de novos cheio. `next` é `null` quando o dia acabou: nem a contagem é gravada.
 */
export function countReport(
  saved: DayCount | undefined,
  day: number,
  known: boolean,
): { accepted: boolean; next: DayCount | null } {
  const count = saved?.day === day ? saved : { day, reports: 0, fresh: 0, dropped: 0 };
  if (count.reports >= MAX_REPORTS_PER_DAY) return { accepted: false, next: null };
  const next = { ...count, reports: count.reports + 1 };
  if (known) return { accepted: true, next };
  if (count.fresh >= MAX_NEW_PER_DAY) {
    return { accepted: false, next: { ...next, dropped: count.dropped + 1 } };
  }
  return { accepted: true, next: { ...next, fresh: count.fresh + 1 } };
}
