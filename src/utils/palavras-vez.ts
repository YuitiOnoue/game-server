import type { AppDatabase } from '@/db/types';
import { drawToolWord } from '@/db/word-draw';
import { lerVez, proximoNumero, type VezPalavras } from '@/domain/online/palavras';
import { registroHost } from '@/utils/registro-host';

const REGISTRO = 'palavras-vez-v1';

/**
 * Vez de Palavras na sala online (RF-08.12), no host. Fica fora da tela para a palavra continuar no
 * aparelho da pessoa enquanto o host usa a partida ou o Timer, e guardada com o registro da sala
 * para valer depois de recarregar (RF-14.9).
 */
let atual: VezPalavras | null | undefined;
const ouvintes = new Set<() => void>();

function lerGuardada(): VezPalavras | null {
  try {
    return lerVez(registroHost.getItemSync(REGISTRO));
  } catch {
    return null;
  }
}

function definir(vez: VezPalavras | null): void {
  atual = vez;
  try {
    if (vez) registroHost.setItemSync(REGISTRO, JSON.stringify(vez));
    else registroHost.removeItemSync(REGISTRO);
  } catch {
    // Sem armazenamento, a vez vale até recarregar.
  }
  for (const ouvinte of ouvintes) ouvinte();
}

export const palavrasVez = {
  subscribe(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },

  getSnapshot(): VezPalavras | null {
    if (atual === undefined) atual = lerGuardada();
    return atual;
  },

  /** Sorteia para um jogador. `aqui`: a palavra aparece neste celular. */
  comecar(
    db: AppDatabase,
    vez: Pick<VezPalavras, 'sessionId' | 'codigo' | 'jogador' | 'aqui' | 'origem'>,
  ): void {
    const sorteio = drawToolWord(db, vez.sessionId, vez.origem);
    if (!sorteio) return;
    definir({ ...vez, ...sorteio, numero: proximoNumero(this.getSnapshot(), Date.now()) });
  },

  /** Troca a palavra `numero` pela próxima. Um pedido repetido ou atrasado não sorteia de novo. */
  proxima(db: AppDatabase, numero: number): void {
    const vez = this.getSnapshot();
    if (!vez || vez.numero !== numero || vez.acabou) return;
    const sorteio = drawToolWord(db, vez.sessionId, vez.origem);
    definir(
      sorteio
        ? { ...vez, ...sorteio, numero: proximoNumero(vez, Date.now()) }
        : { ...vez, acabou: true },
    );
  },

  mostrarAqui(): void {
    const vez = this.getSnapshot();
    if (vez && !vez.aqui) definir({ ...vez, aqui: true });
  },

  encerrar(): void {
    if (this.getSnapshot()) definir(null);
  },
};
