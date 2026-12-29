/**
 * Palavra proibida no modo online (PRO-06, docs/requisitos/jogos/palavra-proibida.md): quem
 * descreve e os outros times veem a palavra no próprio aparelho; os colegas, só o tempo e o placar.
 * O jogo continua no host, com as regras de `src/domain/palavra-proibida.ts`; aqui só se decide a
 * tela de cada um (RF-14.8) e quem pode fazer cada jogada (RF-14.13). No jogo sem times (PRO-07),
 * todos os que não descrevem adivinham.
 */
import { cleanEntry, MAX_FORBIDDEN } from '../dictionary';
import { MAX_GROUP_WORDS, type GroupWord } from '../group-words';
import { competitorLabel, turnLabel, type MatchState } from '../match';
import {
  canScoreHit,
  forbiddenAlert,
  forbiddenGuessers,
  forbiddenTurnPoints,
  isSolo,
  needsGroupForbidden,
  othersSeeWord,
  WORD_OUTCOMES,
  type WordOutcome,
} from '../palavra-proibida';
import { matchPlacement } from '../placement';
import { currentRoundNumber, totals } from '../scoring';
import type { PlayerId } from '../teams';
import type { TimerAlert } from '../timer';
import { currentTurn } from '../turns';
import { corDoLobby } from './impostor';

/** `adivinha`: colega de quem descreve ou, sem times, todos os outros; nunca recebe a palavra (PRO-06.3). */
export type PapelProibida = 'descreve' | 'fiscal' | 'adivinha';

/** Últimas palavras da vez mandadas aos aparelhos: a mensagem da sala tem limite de tamanho. */
const MAX_PALAVRAS_DA_VEZ = 60;

export type FaseProibida =
  /** A vez ainda não começou. */
  | { tipo: 'preparar' }
  /** PRO-01.8: o host precisa pedir palavras novas. */
  | { tipo: 'faltam-palavras' }
  | {
      tipo: 'vez';
      restanteMs: number;
      correndo: boolean;
      acertos: number;
      /** Posição da palavra na vez: uma jogada só vale para a palavra que a pessoa viu. */
      indice: number;
      /** `null` para quem adivinha e, na pausa, para todos (PRO-03.6). */
      palavra: GroupWord | null;
    }
  | {
      tipo: 'conferir';
      pontos: number;
      semPalavras: boolean;
      /** MIM-01.4: a vez parou no acerto, e não por falta de palavras. */
      acertou?: true;
      palavras: PalavraConferida[];
    }
  /** Vencedores: índice do time ou, sem times, nome do jogador. */
  | { tipo: 'fim'; vencedores: (number | string)[]; empate: boolean; interrompida: boolean };

/** `quem` acertou, no jogo sem times (PRO-07.4). */
type PalavraConferida = { texto: string; resultado: WordOutcome; quem?: string };

/** Pontos de um time ou, sem times, de um jogador. `posicao` só na colocação final. */
export type LinhaProibida = { pontos: number; posicao?: number } & (
  { time: number } | { jogador: string; cor?: number }
);

export type PessoaProibida = { id: PlayerId; nome: string; cor?: number };

/** PRO-07, MIM-06: só no jogo sem times. */
export type SemTimes = {
  /** Quem pode ter acertado; vazio para quem não descreve. */
  adivinhas: PessoaProibida[];
  /** As palavras são do grupo: quem escreveu a da vez não responde (PRO-07.5). */
  doGrupo: boolean;
};

/** `alvo`: pontos que encerram a partida, ou `null` se ela é por rodadas (MIM-01.5). */
export type Mimica = { alvo: number | null };

export type TelaProibida = {
  tela: 'palavra-proibida';
  nome: string;
  cor?: number;
  partida: number;
  vez: number;
  /** `null` sem times e para o host que não está em nenhum. */
  time: number | null;
  papel: PapelProibida;
  /** Quem descreve, com o time. */
  quem: string;
  /** RF-01.15: cor de quem descreve. À parte de `cor`, que é a de quem recebe a tela. */
  corDeQuem?: number;
  timeDaVez: number | null;
  /** PRO-01.9: `false` = só quem descreve vê a palavra, e ele mesmo marca a proibida. */
  outrosVeem: boolean;
  /** PRO-03.5: alerta do fim do tempo. */
  alerta: TimerAlert;
  rodada: number;
  rodadas: number;
  /** Só na Mímica (docs/requisitos/jogos/mimica.md). */
  mimica?: Mimica;
  semTimes?: SemTimes;
  placar: LinhaProibida[];
  fase: FaseProibida;
};

/** PRO-06.7: escrever as palavras do grupo no próprio aparelho. */
export type TelaProibidaEscrever = {
  tela: 'palavra-proibida-escrever';
  nome: string;
  cor?: number;
  /** Pedido de palavras a que a tela pertence: palavra atrasada não vale para outro. */
  momento?: string;
  quantas: number;
  /** Ausente na Palavra proibida: na Mímica, as palavras não têm proibidas (MIM-01.3). */
  mimica?: true;
  enviadas: boolean;
  /** Uma recusa do host é uma decisão nova: as palavras recusadas não voltam a ser enviadas. */
  tentativa: number;
  erro: string | null;
};

export function papelProibida(state: MatchState, jogador: PlayerId): PapelProibida | null {
  if (state.proibida && isSolo(state.proibida)) {
    if (currentTurn(state.turns).player === jogador) return 'descreve';
    return state.turns.order.includes(jogador) ? 'adivinha' : null;
  }
  const time = state.turns.members.findIndex((membros) => membros.includes(jogador));
  if (time < 0) return null;
  const vez = currentTurn(state.turns);
  if (vez.player === jogador) return 'descreve';
  return vez.team === time ? 'adivinha' : 'fiscal';
}

/** Posição da cor de cada jogador na sessão (RF-01.15). */
type CoresProibida = Readonly<Partial<Record<number, number>>>;

/**
 * Tela de um jogador. `null` se ele não está na partida. `acabaEm` é o fim do tempo no relógio do
 * host, ou `null` com a vez parada.
 */
export function telaProibida(
  partida: number,
  state: MatchState,
  jogador: PlayerId,
  nomes: Readonly<Record<number, string>>,
  acabaEm: number | null,
  agora: number,
  cores: CoresProibida = {},
): TelaProibida | null {
  const papel = papelProibida(state, jogador);
  return papel && montar(partida, state, jogador, papel, nomes, acabaEm, agora, cores);
}

/** Tela do host. Fora dos times, ele acompanha sem ver a palavra. */
export function telaProibidaHost(
  partida: number,
  state: MatchState,
  hostId: PlayerId,
  nomes: Readonly<Record<number, string>>,
  acabaEm: number | null,
  agora: number,
  cores: CoresProibida = {},
): TelaProibida | null {
  const papel = papelProibida(state, hostId) ?? 'adivinha';
  return montar(partida, state, hostId, papel, nomes, acabaEm, agora, cores);
}

function montar(
  partida: number,
  state: MatchState,
  jogador: PlayerId,
  papel: PapelProibida,
  nomes: Readonly<Record<number, string>>,
  acabaEm: number | null,
  agora: number,
  cores: CoresProibida = {},
): TelaProibida | null {
  const game = state.proibida;
  if (!game) return null;
  const vez = currentTurn(state.turns);
  const time = state.turns.members.findIndex((membros) => membros.includes(jogador));
  const somas = totals(state.score);
  const terminou = state.status === 'finished';
  const colocacao = terminou && !state.result?.stopped;
  const dono = (key: string) =>
    key.startsWith('p:')
      ? { jogador: competitorLabel(key, nomes), ...corDoLobby(cores[numeroDaChave(key)]) }
      : { time: numeroDaChave(key) };
  const placar = terminou
    ? matchPlacement(state).map(({ key, position, total }) => ({
        ...dono(key),
        pontos: total,
        ...(colocacao && { posicao: position }),
      }))
    : state.score.competitors.map((key) => ({ ...dono(key), pontos: somas[key] ?? 0 }));
  return {
    tela: 'palavra-proibida',
    nome: nomes[jogador] ?? '',
    ...corDoLobby(cores[jogador]),
    partida,
    vez: state.turns.turnNumber,
    time: time < 0 ? null : time,
    papel,
    quem: turnLabel(vez, nomes),
    ...corDeQuem(vez.player === null ? undefined : cores[vez.player]),
    timeDaVez: vez.team,
    outrosVeem: othersSeeWord(game),
    alerta: forbiddenAlert(game),
    rodada: currentRoundNumber(state.score),
    rodadas: game.config.rounds,
    ...(game.config.mime && { mimica: { alvo: game.config.mime.target } }),
    ...(isSolo(game) && {
      semTimes: {
        adivinhas:
          papel === 'descreve'
            ? forbiddenGuessers(state).map((id) => ({
                id,
                nome: nomes[id] ?? '',
                ...corDoLobby(cores[id]),
              }))
            : [],
        doGrupo: !!game.bank,
      },
    }),
    placar,
    fase: faseDe(state, papel, nomes, acabaEm, agora),
  };
}

function corDeQuem(valor: unknown): { corDeQuem?: number } {
  const { cor } = corDoLobby(valor);
  return cor === undefined ? {} : { corDeQuem: cor };
}

const numeroDaChave = (key: string) => Number(key.slice(2));

function faseDe(
  state: MatchState,
  papel: PapelProibida,
  nomes: Readonly<Record<number, string>>,
  acabaEm: number | null,
  agora: number,
): FaseProibida {
  if (state.status === 'finished') {
    return {
      tipo: 'fim',
      vencedores: (state.result?.winners ?? []).map((key) =>
        key.startsWith('p:') ? competitorLabel(key, nomes) : numeroDaChave(key),
      ),
      empate: state.result?.draw === true,
      interrompida: state.result?.stopped === true,
    };
  }
  const game = state.proibida;
  const turn = game?.turn;
  if (!game || !turn) return { tipo: needsGroupForbidden(state) ? 'faltam-palavras' : 'preparar' };
  if (turn.over) {
    return {
      tipo: 'conferir',
      pontos: forbiddenTurnPoints(game),
      semPalavras: turn.leftMs > 0,
      ...(turn.endedByHit && { acertou: true as const }),
      palavras: turn.results.slice(-MAX_PALAVRAS_DA_VEZ).map(({ text, outcome, by }) => ({
        texto: text,
        resultado: outcome,
        ...(by !== undefined && { quem: nomes[by] ?? '' }),
      })),
    };
  }
  const correndo = acabaEm !== null;
  return {
    tipo: 'vez',
    restanteMs: acabaEm === null ? turn.leftMs : Math.max(0, acabaEm - agora),
    correndo,
    acertos: turn.results.filter((r) => r.outcome === 'hit').length,
    indice: turn.results.length,
    palavra:
      correndo && (papel === 'descreve' || (papel === 'fiscal' && othersSeeWord(game)))
        ? turn.word
        : null,
  };
}

export type JogadaProibida =
  | { tipo: 'comecar' | 'pausar' | 'continuar' }
  /** `quem` acertou, no jogo sem times (PRO-07.3). */
  | { tipo: 'palavra'; indice: number; resultado: WordOutcome; quem?: PlayerId };

export type MensagemProibida = {
  acao: 'palavra-proibida';
  partida: number;
  vez: number;
  jogada: JogadaProibida;
};

export function mensagemProibida(tela: TelaProibida, jogada: JogadaProibida): MensagemProibida {
  return { acao: 'palavra-proibida', partida: tela.partida, vez: tela.vez, jogada };
}

/**
 * RF-14.13: a jogada é desta partida e desta vez, e o jogador pode fazê-la? Quem descreve começa,
 * pausa, continua, acerta e pula; quem é de outro time marca a proibida ou, se só quem descreve vê a
 * palavra, ele mesmo (PRO-06.1). Se duas pessoas tocam juntas, a segunda chega com a palavra
 * anterior e não conta. Na Mímica não há proibida (MIM-02.4), e sem times ela só entra na
 * conferência (PRO-07.4).
 */
export function podeJogarProibida(
  state: MatchState,
  jogador: PlayerId,
  { vez, jogada }: Pick<MensagemProibida, 'vez' | 'jogada'>,
): boolean {
  const game = state.proibida;
  if (state.status !== 'playing' || !game || state.turns.turnNumber !== vez) return false;
  const papel = papelProibida(state, jogador);
  const { turn } = game;
  if (jogada.tipo === 'comecar') {
    return papel === 'descreve' && !turn && !needsGroupForbidden(state);
  }
  if (!turn || turn.over) return false;
  if (jogada.tipo !== 'palavra') return papel === 'descreve';
  if (jogada.indice !== turn.results.length) return false;
  if (jogada.resultado === 'foul') {
    if (game.config.mime || isSolo(game)) return false;
    return papel === (othersSeeWord(game) ? 'fiscal' : 'descreve');
  }
  if (jogada.resultado === 'hit' && !canScoreHit(state, jogada.quem)) return false;
  return papel === 'descreve';
}

type MensagemPalavras = {
  acao: 'palavra-proibida-escrever';
  palavras: GroupWord[];
};

export function mensagemPalavras(palavras: readonly GroupWord[]): MensagemPalavras {
  return { acao: 'palavra-proibida-escrever', palavras: [...palavras] };
}

const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null;
const natural = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;
const inteiro = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor);
const textos = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.every((item) => typeof item === 'string');
const resultado = (valor: unknown): valor is WordOutcome =>
  WORD_OUTCOMES.includes(valor as WordOutcome);

/** RF-14.13: lê a jogada de um convidado. `null` se não for uma mensagem do jogo. */
export function lerMensagemProibida(dados: unknown): MensagemProibida | null {
  if (!objeto(dados) || dados.acao !== 'palavra-proibida') return null;
  const { partida, vez, jogada } = dados;
  if (!natural(partida) || !natural(vez) || !objeto(jogada)) return null;
  const base = { acao: 'palavra-proibida' as const, partida, vez };
  const { tipo, indice, quem } = jogada;
  if (tipo === 'comecar' || tipo === 'pausar' || tipo === 'continuar') {
    return { ...base, jogada: { tipo } };
  }
  if (tipo === 'palavra' && natural(indice) && resultado(jogada.resultado)) {
    if (quem !== undefined && !natural(quem)) return null;
    return {
      ...base,
      jogada: { tipo, indice, resultado: jogada.resultado, ...(quem !== undefined && { quem }) },
    };
  }
  return null;
}

/** RF-14.13: palavras escritas num aparelho, limpas como as do host (PRO-01.7). */
export function lerPalavrasProibidas(dados: unknown): GroupWord[] | null {
  if (!objeto(dados) || dados.acao !== 'palavra-proibida-escrever') return null;
  const { palavras } = dados;
  if (!Array.isArray(palavras) || palavras.length === 0 || palavras.length > MAX_GROUP_WORDS) {
    return null;
  }
  const lidas: GroupWord[] = [];
  for (const palavra of palavras as unknown[]) {
    const lida = lerPalavra(palavra);
    const limpa =
      lida && cleanEntry({ text: lida.text, category: '', hint: null, forbidden: lida.forbidden });
    if (!limpa) return null;
    lidas.push({ text: limpa.text, forbidden: limpa.forbidden });
  }
  return lidas;
}

function lerPalavra(valor: unknown): GroupWord | null {
  if (!objeto(valor) || typeof valor.text !== 'string' || !textos(valor.forbidden)) return null;
  return { text: valor.text, forbidden: valor.forbidden.slice(0, MAX_FORBIDDEN) };
}

function lerFase(fase: Record<string, unknown>): FaseProibida | null {
  switch (fase.tipo) {
    case 'preparar':
    case 'faltam-palavras':
      return { tipo: fase.tipo };
    case 'vez': {
      const { restanteMs, correndo, acertos, indice } = fase;
      const palavra = fase.palavra === null ? null : lerPalavra(fase.palavra);
      if (
        !natural(restanteMs) ||
        typeof correndo !== 'boolean' ||
        !natural(acertos) ||
        !natural(indice) ||
        (fase.palavra !== null && !palavra)
      ) {
        return null;
      }
      return { tipo: 'vez', restanteMs, correndo, acertos, indice, palavra };
    }
    case 'conferir': {
      const { pontos, semPalavras, palavras } = fase;
      if (!inteiro(pontos) || typeof semPalavras !== 'boolean' || !Array.isArray(palavras)) {
        return null;
      }
      const lidas: PalavraConferida[] = [];
      for (const palavra of palavras as unknown[]) {
        if (!objeto(palavra) || typeof palavra.texto !== 'string') return null;
        if (!resultado(palavra.resultado)) return null;
        lidas.push({
          texto: palavra.texto,
          resultado: palavra.resultado,
          ...(typeof palavra.quem === 'string' && { quem: palavra.quem }),
        });
      }
      return {
        tipo: 'conferir',
        pontos,
        semPalavras,
        ...(fase.acertou === true && { acertou: true as const }),
        palavras: lidas,
      };
    }
    case 'fim': {
      const { vencedores, empate, interrompida } = fase;
      if (
        !Array.isArray(vencedores) ||
        !vencedores.every((v) => natural(v) || typeof v === 'string') ||
        typeof empate !== 'boolean' ||
        typeof interrompida !== 'boolean'
      ) {
        return null;
      }
      return { tipo: 'fim', vencedores, empate, interrompida };
    }
    default:
      return null;
  }
}

function lerPlacar(valor: unknown): LinhaProibida[] | null {
  if (!Array.isArray(valor)) return null;
  const linhas: LinhaProibida[] = [];
  for (const linha of valor as unknown[]) {
    if (!objeto(linha) || !inteiro(linha.pontos)) return null;
    const pontos = {
      pontos: linha.pontos,
      ...(natural(linha.posicao) && { posicao: linha.posicao }),
    };
    if (natural(linha.time)) linhas.push({ time: linha.time, ...pontos });
    else if (typeof linha.jogador === 'string') {
      linhas.push({ jogador: linha.jogador, ...corDoLobby(linha.cor), ...pontos });
    } else return null;
  }
  return linhas;
}

function lerMimica(valor: unknown): { mimica?: Mimica } {
  if (!objeto(valor)) return {};
  return { mimica: { alvo: natural(valor.alvo) ? valor.alvo : null } };
}

function lerSemTimes(valor: unknown): { semTimes?: SemTimes } | null {
  if (valor === undefined) return {};
  if (!objeto(valor) || !Array.isArray(valor.adivinhas)) return null;
  const adivinhas: PessoaProibida[] = [];
  for (const pessoa of valor.adivinhas as unknown[]) {
    if (!objeto(pessoa) || !natural(pessoa.id) || typeof pessoa.nome !== 'string') return null;
    adivinhas.push({ id: pessoa.id, nome: pessoa.nome, ...corDoLobby(pessoa.cor) });
  }
  return { semTimes: { adivinhas, doGrupo: valor.doGrupo === true } };
}

/** Host com app anterior não manda a escolha, e nele o alerta sempre toca e vibra. */
function lerAlerta(valor: unknown): TimerAlert {
  if (!objeto(valor)) return { sound: true, vibrate: true };
  return { sound: valor.sound === true, vibrate: valor.vibrate === true };
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaProibida(dados: Record<string, unknown>): TelaProibida | null {
  const { nome, partida, vez, time, papel, quem, timeDaVez, rodada, rodadas, fase } = dados;
  const placar = lerPlacar(dados.placar);
  const semTimes = lerSemTimes(dados.semTimes);
  if (
    dados.tela !== 'palavra-proibida' ||
    typeof nome !== 'string' ||
    !natural(partida) ||
    !natural(vez) ||
    (time !== null && !natural(time)) ||
    (papel !== 'descreve' && papel !== 'fiscal' && papel !== 'adivinha') ||
    typeof quem !== 'string' ||
    (timeDaVez !== null && !natural(timeDaVez)) ||
    !natural(rodada) ||
    !natural(rodadas) ||
    !placar ||
    !semTimes ||
    !objeto(fase)
  ) {
    return null;
  }
  const lida = lerFase(fase);
  return (
    lida && {
      tela: 'palavra-proibida',
      nome,
      ...corDoLobby(dados.cor),
      partida,
      vez,
      time,
      papel,
      quem,
      ...corDeQuem(dados.corDeQuem),
      timeDaVez,
      outrosVeem: dados.outrosVeem !== false,
      alerta: lerAlerta(dados.alerta),
      rodada,
      rodadas,
      ...lerMimica(dados.mimica),
      ...semTimes,
      placar,
      fase: lida,
    }
  );
}

export function lerTelaProibidaEscrever(
  dados: Record<string, unknown>,
): TelaProibidaEscrever | null {
  const { nome, momento, quantas, enviadas, tentativa, erro } = dados;
  if (
    dados.tela !== 'palavra-proibida-escrever' ||
    typeof nome !== 'string' ||
    !natural(quantas) ||
    quantas < 1 ||
    quantas > MAX_GROUP_WORDS ||
    typeof enviadas !== 'boolean' ||
    !natural(tentativa) ||
    (erro !== null && typeof erro !== 'string')
  ) {
    return null;
  }
  return {
    tela: 'palavra-proibida-escrever',
    nome,
    ...corDoLobby(dados.cor),
    ...(typeof momento === 'string' && { momento }),
    quantas,
    ...(dados.mimica === true && { mimica: true as const }),
    enviadas,
    tentativa,
    erro,
  };
}
