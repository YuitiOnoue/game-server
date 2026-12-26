/**
 * Stop no modo online (STP-05, docs/requisitos/jogos/stop.md): cada um escreve as respostas no
 * próprio aparelho. O jogo continua no host, com as regras de `src/domain/stop.ts`; aqui só se
 * decide a tela de cada um (RF-14.8) e se leem as mensagens (RF-14.13).
 */
import type { MatchState } from '../match';
import { matchPlacement } from '../placement';
import { currentRoundNumber } from '../scoring';
import {
  asksForAnotherStopRound,
  MAX_STOP_ANSWER_LENGTH,
  MAX_STOP_CATEGORIES,
  STOP_MARKS,
  stopMark,
  stopMoment,
  stopPlayers,
  stopSoundOn,
  type StopMark,
} from '../stop';
import type { PlayerId } from '../teams';
import { corDoLobby } from './impostor';

export type PessoaStop = { nome: string; cor?: number };

/** `papel`: quem não tem aparelho. `chegando`: o aparelho ainda não mandou as respostas. */
export type RespostaStop = { tipo: 'papel' | 'chegando' } | { tipo: 'escrita'; texto: string };

export type RespostaConferida = PessoaStop & {
  resposta: RespostaStop;
  pontos: StopMark;
};

export type FaseStop =
  /** Entre as rodadas. `pergunta`: o grupo decide se joga mais uma (STP-01.7). */
  | { tipo: 'esperar'; pergunta: boolean }
  /** `respostas`: o que este aparelho já tinha mandado, para continuar depois de recarregar. */
  | { tipo: 'escrever'; restanteMs: number | null; respostas: string[] }
  /** STP-05.4: a escrita acabou e o host espera as respostas deste aparelho. */
  | { tipo: 'entregar'; respostas: string[] }
  /** STP-05.6: a categoria que o host está conferindo. */
  | { tipo: 'conferir'; categoria: number; parou: PessoaStop | null; linhas: RespostaConferida[] }
  | { tipo: 'fim'; vencedores: string[]; empate: boolean };

export type TelaStop = {
  tela: 'stop';
  nome: string;
  cor?: number;
  /** Partida, rodada e letra a que a tela pertence (`stopMoment`). */
  momento: string;
  rodada: number;
  /** `null` = sem número definido. */
  rodadas: number | null;
  letra: string | null;
  categorias: string[];
  /** O fim da escrita toca nos aparelhos (STP-01.8). */
  som: boolean;
  /** `posicao` só na colocação final. */
  placar: (PessoaStop & { pontos: number; posicao?: number })[];
  fase: FaseStop;
};

/** Tela de um jogador, só com o que ele pode ver agora. `null` para quem não está na partida. */
export function telaStop(
  partida: number,
  state: MatchState,
  jogador: PlayerId,
  pessoa: (id: PlayerId) => PessoaStop,
  agora: number,
): TelaStop | null {
  const game = state.stop;
  const naPartida =
    state.status === 'finished'
      ? state.score.competitors.includes(`p:${jogador}`)
      : stopPlayers(state).includes(jogador);
  if (!game || !naPartida) return null;
  const colocacao = state.status === 'finished' && !state.result?.stopped;
  return {
    tela: 'stop',
    ...pessoa(jogador),
    momento: stopMoment(partida, state),
    rodada: currentRoundNumber(state.score),
    rodadas: game.config.rounds,
    letra: game.round?.letter ?? null,
    categorias: game.config.categories,
    som: stopSoundOn(game.config),
    placar: matchPlacement(state).map(({ key, position, total }) => ({
      ...pessoa(Number(key.slice(2))),
      pontos: total,
      ...(colocacao && { posicao: position }),
    })),
    fase: faseDe(state, jogador, pessoa, agora),
  };
}

function faseDe(
  state: MatchState,
  jogador: PlayerId,
  pessoa: (id: PlayerId) => PessoaStop,
  agora: number,
): FaseStop {
  if (state.status === 'finished') {
    return {
      tipo: 'fim',
      vencedores: (state.result?.winners ?? []).map((key) => pessoa(Number(key.slice(2))).nome),
      empate: state.result?.draw === true,
    };
  }
  const game = state.stop!;
  const { round } = game;
  // Uma rodada começada no papel, antes de a sala abrir, termina no celular do host.
  if (!round || !round.answers) {
    return { tipo: 'esperar', pergunta: asksForAnotherStopRound(state) };
  }
  const respostas = round.answers[jogador] ?? game.config.categories.map(() => '');
  if (round.phase === 'writing') {
    const restanteMs = round.endsAt == null ? null : Math.max(0, round.endsAt - agora);
    return { tipo: 'escrever', restanteMs, respostas };
  }
  if (round.pending?.includes(jogador)) return { tipo: 'entregar', respostas };
  return {
    tipo: 'conferir',
    categoria: round.category,
    parou: round.stoppedBy == null ? null : pessoa(round.stoppedBy),
    linhas: stopPlayers(state).map((id) => ({
      ...pessoa(id),
      resposta: respostaConferida(state, id),
      pontos: stopMark(round, round.category, id),
    })),
  };
}

/** Resposta de um jogador na categoria em conferência. */
export function respostaConferida(state: MatchState, jogador: PlayerId): RespostaStop {
  const round = state.stop?.round;
  if (round?.pending?.includes(jogador)) return { tipo: 'chegando' };
  const texto = round?.answers?.[jogador]?.[round.category];
  return texto === undefined ? { tipo: 'papel' } : { tipo: 'escrita', texto };
}

function lerResposta(valor: unknown): RespostaStop | null {
  if (!objeto(valor)) return null;
  const { tipo, texto } = valor;
  if (tipo === 'papel' || tipo === 'chegando') return { tipo };
  return tipo === 'escrita' && typeof texto === 'string' ? { tipo, texto } : null;
}

/** `rascunho`: o que já foi escrito. `parar`: "Stop!". `entregar`: respostas depois do "Stop!". */
export type JogadaStop = 'rascunho' | 'parar' | 'entregar';

export type MensagemStop = {
  acao: 'stop';
  momento: string;
  jogada: JogadaStop;
  respostas: string[];
};

export function mensagemStop(
  { momento }: Pick<TelaStop, 'momento'>,
  jogada: JogadaStop,
  respostas: readonly string[],
): MensagemStop {
  return { acao: 'stop', momento, jogada, respostas: [...respostas] };
}

const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null;
const natural = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;
const textos = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.every((item) => typeof item === 'string');

/** RF-14.13: lê a mensagem de um convidado. `null` se não for do jogo ou estiver fora do formato. */
export function lerMensagemStop(dados: unknown): MensagemStop | null {
  if (!objeto(dados) || dados.acao !== 'stop' || typeof dados.momento !== 'string') return null;
  const { momento, jogada, respostas } = dados;
  if (jogada !== 'rascunho' && jogada !== 'parar' && jogada !== 'entregar') return null;
  if (!textos(respostas) || respostas.length > MAX_STOP_CATEGORIES) return null;
  if (respostas.some((resposta) => resposta.length > MAX_STOP_ANSWER_LENGTH)) return null;
  return { acao: 'stop', momento, jogada, respostas };
}

function lerPessoa(valor: unknown): PessoaStop | null {
  if (!objeto(valor) || typeof valor.nome !== 'string') return null;
  return { nome: valor.nome, ...corDoLobby(valor.cor) };
}

/** Lê uma lista em que cada item é uma pessoa e mais alguns campos. */
function lerPessoas<T extends object>(
  valor: unknown,
  extra: (item: Record<string, unknown>) => T | null,
): (PessoaStop & T)[] | null {
  if (!Array.isArray(valor)) return null;
  const lidas: (PessoaStop & T)[] = [];
  for (const item of valor as unknown[]) {
    const pessoa = lerPessoa(item);
    const campos = pessoa && extra(item as Record<string, unknown>);
    if (!campos) return null;
    lidas.push({ ...pessoa, ...campos });
  }
  return lidas;
}

function lerFase(fase: Record<string, unknown>, categorias: number): FaseStop | null {
  const { respostas, restanteMs } = fase;
  const respostasOk = textos(respostas) && respostas.length === categorias;
  switch (fase.tipo) {
    case 'esperar':
      return typeof fase.pergunta === 'boolean'
        ? { tipo: 'esperar', pergunta: fase.pergunta }
        : null;
    case 'escrever':
      return respostasOk && (restanteMs === null || natural(restanteMs))
        ? { tipo: 'escrever', restanteMs, respostas }
        : null;
    case 'entregar':
      return respostasOk ? { tipo: 'entregar', respostas } : null;
    case 'conferir': {
      const { categoria } = fase;
      const parou = fase.parou === null ? null : lerPessoa(fase.parou);
      const linhas = lerPessoas(fase.linhas, ({ resposta, pontos }) => {
        const lida = lerResposta(resposta);
        return lida && STOP_MARKS.includes(pontos as StopMark)
          ? { resposta: lida, pontos: pontos as StopMark }
          : null;
      });
      if (!natural(categoria) || categoria >= categorias || !linhas) return null;
      if (fase.parou !== null && !parou) return null;
      return { tipo: 'conferir', categoria, parou, linhas };
    }
    case 'fim':
      return textos(fase.vencedores) && typeof fase.empate === 'boolean'
        ? { tipo: 'fim', vencedores: fase.vencedores, empate: fase.empate }
        : null;
    default:
      return null;
  }
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaStop(dados: Record<string, unknown>): TelaStop | null {
  const { momento, rodada, rodadas, letra, categorias } = dados;
  const pessoa = lerPessoa(dados);
  const placar = lerPessoas(dados.placar, ({ pontos, posicao }) =>
    natural(pontos) ? { pontos, ...(natural(posicao) && { posicao }) } : null,
  );
  if (
    dados.tela !== 'stop' ||
    !pessoa ||
    typeof momento !== 'string' ||
    !natural(rodada) ||
    (rodadas !== null && !natural(rodadas)) ||
    (letra !== null && typeof letra !== 'string') ||
    !textos(categorias) ||
    !placar ||
    !objeto(dados.fase)
  ) {
    return null;
  }
  const fase = lerFase(dados.fase, categorias.length);
  // Um host com a versão anterior não manda `som`, e o Stop dele toca.
  const som = dados.som !== false;
  return (
    fase && {
      tela: 'stop',
      ...pessoa,
      momento,
      rodada,
      rodadas,
      letra,
      categorias,
      som,
      placar,
      fase,
    }
  );
}
