/**
 * Limite de mensagens de cada convidado (RF-14.13). Cada aparelho tem uma reserva que gasta a cada
 * mensagem e se refaz com o tempo: uma pessoa jogando nunca chega ao fim dela, um programa em laço
 * sim. TypeScript puro, usado pela sala.
 */
export const RAJADA_CONVIDADO = 40;
export const MENSAGENS_POR_SEGUNDO = 10;

/** Acima disso, esquece os aparelhos com a reserva cheia. */
const MAX_LEMBRADOS = 100;

type Reserva = { resta: number; em: number };

export class RitmoConvidados {
  private reservas = new Map<string, Reserva>();

  /** Conta uma mensagem. `false` se o aparelho passou do limite. */
  permite(aparelho: string, agora: number): boolean {
    const resta = this.restaAgora(this.reservas.get(aparelho), agora);
    if (this.reservas.size >= MAX_LEMBRADOS) this.esquecer(agora);
    this.reservas.set(aparelho, { resta: Math.max(0, resta - 1), em: agora });
    return resta >= 1;
  }

  private restaAgora(reserva: Reserva | undefined, agora: number): number {
    if (!reserva) return RAJADA_CONVIDADO;
    const refeita = (Math.max(0, agora - reserva.em) / 1000) * MENSAGENS_POR_SEGUNDO;
    return Math.min(RAJADA_CONVIDADO, reserva.resta + refeita);
  }

  private esquecer(agora: number): void {
    for (const [aparelho, reserva] of this.reservas) {
      if (this.restaAgora(reserva, agora) >= RAJADA_CONVIDADO) this.reservas.delete(aparelho);
    }
  }
}
