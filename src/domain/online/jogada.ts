/**
 * Jogada guardada no aparelho do convidado (RF-14.9): se o host está fora, ela espera e vai quando
 * ele voltar. A tela nova do host é a confirmação: enquanto ela pedir a mesma decisão, a jogada não
 * chegou. TypeScript puro; a conexão fica em `src/utils/sala-convidado.ts`.
 */
import type { TelaConvidado } from './lobby';
import type { TelaMostLikely } from './quem-e-mais-provavel';

// QMP-04: o reenvio pode ser testado antes de a tela do jogo ser registrada no lobby.
type TelaDaJogada = TelaConvidado | TelaMostLikely;

export type JogadaGuardada = {
  /** Decisão que a tela pedia quando a pessoa jogou (`momentoDaTela`). */
  momento: string;
  dados: Record<string, unknown>;
  /** Quando a pessoa jogou, no relógio deste aparelho. */
  em: number;
};

/** A partir daqui, o host fica sabendo há quanto tempo a jogada esperava. */
const ESPERA_MINIMA_MS = 1000;

/** Decisão que a tela pede ao jogador. `null` se não pede nada que possa esperar o host. */
export function momentoDaTela(tela: TelaDaJogada | null): string | null {
  if (!tela) return null;
  switch (tela.tela) {
    case 'impostor-revelar':
    case 'impostor-votar':
    case 'impostor-escrever':
    case 'impostor-rodada':
    case 'impostor-palpite': {
      // Host com app anterior não diz a partida e a rodada: uma jogada atrasada valeria na errada.
      if (tela.momento === undefined) return null;
      if (tela.tela === 'impostor-rodada' && !tela.podeArriscar) return null;
      if (tela.tela === 'impostor-palpite' && tela.enviado) return null;
      const tentativa = tela.tela === 'impostor-escrever' ? tela.tentativa : 0;
      return [tela.tela, tela.momento, tentativa].join(':');
    }
    case 'adivinhe-a-frase': {
      const { kind } = tela.phase;
      const joga = kind === 'writing' || kind === 'voting' || kind === 'guessing';
      return joga && !tela.guessing ? [tela.tela, tela.gameId, tela.turn, kind].join(':') : null;
    }
    case 'meu-top-5': {
      const { kind } = tela.phase;
      const joga = kind === 'write' || kind === 'rank' || kind === 'guess';
      return joga ? [tela.tela, tela.matchId, tela.turn, kind].join(':') : null;
    }
    case 'quem-sou-eu':
      if (tela.fase.tipo === 'jogo') {
        return tela.fase.jogada === undefined
          ? null
          : [tela.tela, 'vez', tela.fase.jogada].join(':');
      }
      return tela.fase.tipo === 'escrever' && tela.fase.alvo
        ? [tela.tela, tela.fase.passo, tela.fase.alvo.id].join(':')
        : null;
    case 'palavra-proibida': {
      // Na pausa a palavra é a mesma: o toque guardado antes dela ainda vale (PRO-06.5).
      if (tela.fase.tipo !== 'vez' || tela.papel === 'adivinha') return null;
      if (tela.papel === 'fiscal' && !tela.outrosVeem) return null;
      return [tela.tela, tela.partida, tela.vez, tela.fase.indice].join(':');
    }
    case 'palavra-proibida-escrever':
      return tela.enviadas || tela.momento === undefined
        ? null
        : [tela.tela, tela.momento, tela.tentativa].join(':');
    case 'stop': {
      // Guarda o "Stop!" e as respostas finais; o rascunho vai direto (STP-05.2).
      const { tipo } = tela.fase;
      return tipo === 'escrever' || tipo === 'entregar'
        ? [tela.tela, tela.momento, tipo].join(':')
        : null;
    }
    case 'quem-e-mais-provavel':
      return tela.phase === 'voting' && !tela.confirmed
        ? JSON.stringify([tela.tela, tela.id, tela.round])
        : null;
    case 'ordem-secreta':
      return tela.fase.tipo === 'distribuir' && !tela.fase.visto
        ? [tela.tela, tela.rodada].join(':')
        : null;
    case 'funcoes-secretas':
      return tela.fase.tipo === 'ver' && !tela.fase.visto
        ? [tela.tela, tela.distribuicao].join(':')
        : null;
    case 'palavras':
      return tela.acabou ? null : [tela.tela, tela.numero].join(':');
    case 'palavras-escrever':
      return tela.enviadas || tela.momento === undefined
        ? null
        : [tela.tela, tela.momento, tela.tentativa].join(':');
    default:
      return null;
  }
}

/** A tela mostra agora uma jogada que pode esperar o host? */
export function podeJogarSemHost(tela: TelaConvidado): boolean {
  // Com a vez parada, a palavra e os botões somem.
  if (tela.tela === 'palavra-proibida' && !(tela.fase.tipo === 'vez' && tela.fase.correndo)) {
    return false;
  }
  return momentoDaTela(tela) !== null;
}

/** Telas de um jogo com ações no aparelho: continuam abertas enquanto o host está fora. */
export function continuaSemHost(tela: TelaDaJogada): boolean {
  return (
    (tela.tela.startsWith('impostor-') && tela.tela !== 'impostor-placar') ||
    tela.tela.startsWith('adivinhe-a-frase') ||
    tela.tela === 'meu-top-5' ||
    tela.tela.startsWith('palavra-proibida') ||
    tela.tela === 'stop' ||
    tela.tela === 'palavras' ||
    tela.tela === 'palavras-escrever' ||
    tela.tela === 'quem-sou-eu' ||
    tela.tela === 'ordem-secreta' ||
    tela.tela === 'quem-e-mais-provavel' ||
    tela.tela === 'funcoes-secretas'
  );
}

/**
 * O que fazer com a jogada guardada quando chega uma tela do host. `reenviar`: ele ainda espera a
 * mesma decisão. `largar`: o jogo seguiu, com ou sem ela. `manter`: a tela não é de um jogo; o host
 * que recarregou manda a espera antes de abrir a partida salva.
 */
export function aoReceberTela(
  jogada: JogadaGuardada,
  tela: TelaDaJogada,
): 'reenviar' | 'largar' | 'manter' {
  if (momentoDaTela(tela) === jogada.momento) return 'reenviar';
  // Sem jogador ligado ao aparelho, a jogada não é de mais ninguém.
  return tela.tela === 'nome' || continuaSemHost(tela) ? 'largar' : 'manter';
}

/** Dados que vão ao host, com a espera quando ela conta (FRA-03.2). */
export function dadosDaJogada({ dados, em }: JogadaGuardada, agora: number) {
  const esperaMs = agora - em;
  return esperaMs >= ESPERA_MINIMA_MS ? { ...dados, esperaMs } : dados;
}

/** Lê a jogada guardada na página. `null` se não houver ou estiver fora do formato. */
export function lerJogadaGuardada(texto: string | null | undefined): JogadaGuardada | null {
  if (!texto) return null;
  try {
    const { momento, dados, em } = JSON.parse(texto) as Record<string, unknown>;
    if (typeof momento !== 'string' || typeof em !== 'number') return null;
    if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return null;
    return { momento, dados: dados as Record<string, unknown>, em };
  } catch {
    return null;
  }
}

/**
 * RF-14.13: a jogada é da partida e da rodada que o host mostra agora? Aparelho com a página
 * anterior não manda o momento, e a jogada dele continua valendo.
 */
export function doMomento(dados: unknown, momento: string): boolean {
  if (typeof dados !== 'object' || dados === null) return false;
  const recebido = (dados as Record<string, unknown>).momento;
  return recebido === undefined || recebido === momento;
}
