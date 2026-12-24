/**
 * Papel do Impostor que este aparelho já confirmou, para rever durante a rodada (IMP-10.9). Fica
 * só no aparelho que o recebeu: quem viu no celular compartilhado continua sem rever (IMP-02.4).
 */
import type { TelaConvidado } from './lobby';

export type PapelVisto = {
  /** Sala e partida em que ele vale. */
  codigo: string;
  partida: string;
  /** `null`: é o impostor. */
  palavra: string | null;
  dica: string | null;
};

/** O `momento` é "partida:rodada"; o papel vale na partida toda. */
const partidaDe = (momento: string | undefined) => momento?.split(':')[0] || null;

/** Papel mostrado na tela. `null` com um host de app anterior, que não diz a partida. */
export function papelDaTela(codigo: string, tela: TelaConvidado | null): PapelVisto | null {
  if (tela?.tela !== 'impostor-revelar') return null;
  const partida = partidaDe(tela.momento);
  if (!partida) return null;
  const inocente = tela.papel === 'inocente';
  return {
    codigo,
    partida,
    palavra: inocente ? tela.palavra : null,
    dica: inocente ? null : tela.dica,
  };
}

/** O papel guardado é o da rodada que está na tela? */
export function podeRever(papel: PapelVisto, codigo: string, tela: TelaConvidado): boolean {
  return (
    tela.tela === 'impostor-rodada' &&
    papel.codigo === codigo &&
    papel.partida === partidaDe(tela.momento)
  );
}

/** Lê o papel guardado no navegador. `null` se não houver ou estiver fora do formato. */
export function lerPapelVisto(texto: string | null | undefined): PapelVisto | null {
  if (!texto) return null;
  try {
    const { codigo, partida, palavra, dica } = JSON.parse(texto) as Record<string, unknown>;
    if (typeof codigo !== 'string' || typeof partida !== 'string') return null;
    if (palavra !== null && typeof palavra !== 'string') return null;
    if (dica !== null && typeof dica !== 'string') return null;
    return { codigo, partida, palavra, dica };
  } catch {
    return null;
  }
}
