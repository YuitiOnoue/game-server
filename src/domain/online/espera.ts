/**
 * O que está acontecendo enquanto o convidado espera (RF-14.14, IMP-10.5): a segunda linha de
 * "Aguardando o anfitrião". Vai junto da tela de espera; um aparelho com a página anterior a ignora.
 */
import { isSecretPlace, pendingReveals, seenOf, type ImpostorGame } from '../impostor';
import type { PlayerId } from '../teams';
import { inRoom } from './one-device';

export type Andamento =
  /** Distribuição do Impostor: `viu` diz se o dono do aparelho já confirmou o próprio papel. */
  | {
      tipo: 'papel';
      viu: boolean;
      vistos: number;
      total: number;
      /** LOC-09: para o "Como se joga" (RF-14.17). */
      localSecreto?: true;
    }
  | { tipo: 'partida'; participa: boolean };

/**
 * `outras` são os jogadores de cada outra partida em andamento. O Impostor vem primeiro porque é
 * ele que está na sala. `null`: sem jogo.
 */
export function andamentoDe(
  jogador: PlayerId,
  impostor: ImpostorGame | null,
  outras: readonly (readonly PlayerId[])[],
): Andamento | null {
  if (impostor && inRoom(impostor.config)) {
    const joga = impostor.participants.includes(jogador);
    const mestre = impostor.config.wordSource === 'master' && impostor.config.masterId === jogador;
    if (impostor.phase === 'distribution' && (joga || mestre)) {
      return {
        tipo: 'papel',
        viu: joga && !pendingReveals(impostor).includes(jogador),
        vistos: seenOf(impostor).length,
        total: impostor.participants.length,
        ...(isSecretPlace(impostor.config) && { localSecreto: true }),
      };
    }
    return { tipo: 'partida', participa: joga || mestre };
  }
  if (outras.length === 0) return null;
  return { tipo: 'partida', participa: outras.some((jogadores) => jogadores.includes(jogador)) };
}

/** Linhas da espera. Sem andamento, ou com um host de app anterior, vale o texto de sem jogo. */
export function textosDaEspera(andamento: Andamento | undefined): string[] {
  if (!andamento) return ['O anfitrião vai começar o próximo jogo.'];
  if (andamento.tipo === 'papel') {
    const { viu, vistos, total } = andamento;
    return [
      viu ? 'Papel visto. Esperando os outros.' : 'Os outros estão vendo o papel.',
      `${vistos} de ${total} já viram`,
    ];
  }
  return [
    andamento.participa
      ? 'Tem uma partida em andamento. Ela volta quando o host abrir.'
      : 'Tem uma partida em andamento. Você entra na próxima.',
  ];
}

/** Lê o andamento mandado pelo host. Fora do formato, fica de fora e a tela continua valendo. */
export function lerAndamento(v: unknown): { andamento?: Andamento } {
  if (typeof v !== 'object' || v === null) return {};
  const { tipo, viu, vistos, total, participa, localSecreto } = v as Record<string, unknown>;
  if (tipo === 'partida' && typeof participa === 'boolean') {
    return { andamento: { tipo, participa } };
  }
  if (
    tipo === 'papel' &&
    typeof viu === 'boolean' &&
    Number.isSafeInteger(vistos) &&
    Number.isSafeInteger(total)
  ) {
    return {
      andamento: {
        tipo,
        viu,
        vistos: vistos as number,
        total: total as number,
        ...(localSecreto === true && { localSecreto }),
      },
    };
  }
  return {};
}
