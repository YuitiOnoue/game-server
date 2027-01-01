/**
 * "Quem sou eu?" no modo online (QSE-07, docs/requisitos/jogos/quem-sou-eu.md): cada aparelho
 * mostra os personagens dos outros, nunca o do dono. O jogo continua no host, com as regras de
 * `src/domain/quem-sou-eu.ts`; aqui só se decide a tela de cada um (RF-14.8).
 */
import {
  cleanCharacter,
  currentQsePlayer,
  isLastQseRound,
  nextQsePlayer,
  pendingWriters,
  playersInPlay,
  qsePlacement,
  qseRound,
  writingPair,
  writtenCharacters,
  type QsePlayer,
  type QseState,
} from '../quem-sou-eu';
import type { CountdownState } from '../timer';
import { corDoLobby, lerTimer, type TimerOnline } from './impostor';
import type { JogadorLobby } from './lobby';
import { natural, objeto } from './validacao';

/** `personagem` é `null` só para o dono do aparelho, enquanto ele não acertou. */
export type NaRoda = { jogador: JogadorLobby; personagem: string | null };
export type Colocado = {
  /** `null`: não acertou (QSE-05.3). */
  posicao: number | null;
  jogador: JogadorLobby;
  personagem: string;
  perdeu: boolean;
  /** Rodada do acerto e tempo total. Ausentes para quem não acertou e em host com app anterior. */
  rodada?: number;
  segundos?: number;
};

export type TelaQse = {
  tela: 'quem-sou-eu';
  nome: string;
  cor?: number;
  fase:
    /**
     * QSE-07.3: `alvo` é para quem o dono do aparelho escreve, ou `null` se já enviou.
     * Na `surpresa`, o alvo tem um nome genérico para que convidados com app anterior também
     * possam escrever. `passo` é o lugar do autor na roda e `faltam`, quem ainda não escreveu.
     * `escolhidos` são os personagens já enviados (QSE-02.3), se o host os mostra.
     */
    | {
        tipo: 'escrever';
        passo: number;
        alvo: JogadorLobby | null;
        surpresa?: true;
        faltam: JogadorLobby[];
        escolhidos?: NaRoda[];
      }
    /** QSE-07.1: `vez` é `null` enquanto o host ainda distribui os personagens. */
    | {
        tipo: 'jogo';
        vez: JogadorLobby | null;
        minhaVez: boolean;
        /** QSE-04.8: falta na distribuição e com o host num app mais antigo. */
        proximo?: JogadorLobby;
        naRoda: NaRoda[];
        acertaram: Colocado[];
        /** QSE-04.6. Ausente na distribuição e em host com app anterior. */
        rodada?: number;
        /** QSE-05.3: o jogo acaba no fim desta rodada. */
        ultimaRodada?: boolean;
        /** QSE-07.10. Ausente sem timer, na distribuição e em host com app anterior. */
        timer?: TimerOnline;
        /**
         * QSE-07.11: só para quem está na vez, que pode passá-la; diz qual é a vez (`moves`).
         * Ausente em host com app anterior.
         */
        jogada?: number;
      }
    | { tipo: 'fim'; colocacao: Colocado[] };
};

type Cores = Readonly<Partial<Record<number, number>>>;

/** Alvo de apresentação: o destinatário sorteado fica só no estado do host (QSE-01.7). */
const ALVO_SURPRESA: JogadorLobby = { id: 0, name: 'essa pessoa' };

/**
 * QSE-07.10: timer da vez para os aparelhos. `estado` é o que está na tela do host; sem ele (tela
 * fechada), a vez está parada no tempo cheio, como o host a encontra ao voltar.
 */
export function timerDaVez(
  state: QseState,
  estado: CountdownState | null,
  agora: number,
): TimerOnline | null {
  if (state.turnSeconds === null || !currentQsePlayer(state)) return null;
  if (estado && 'endsAt' in estado) {
    return { restanteMs: Math.max(0, estado.endsAt - agora), rodando: true };
  }
  return { restanteMs: estado?.leftMs ?? state.turnSeconds * 1000, rodando: false };
}

const pintor =
  (cores: Cores) =>
  ({ id, name }: QsePlayer): JogadorLobby => ({ id, name, ...corDoLobby(cores[id]) });

/** Quem está na roda, sem o personagem dos `escondidos`. */
function naRodaDe(state: QseState, escondidos: readonly number[], cores: Cores): NaRoda[] {
  return playersInPlay(state).map((p) => ({
    jogador: pintor(cores)(p),
    personagem: escondidos.includes(p.id) ? null : (state.characters[p.id] ?? ''),
  }));
}

function colocadosDe(state: QseState, cores: Cores): Colocado[] {
  return qsePlacement(state).map((r) => ({
    posicao: r.position,
    jogador: pintor(cores)(r.player),
    personagem: r.character,
    perdeu: r.lost,
    ...(r.round !== undefined && { rodada: r.round, segundos: r.seconds }),
  }));
}

/** Tela de um jogador. `null` se ele não está neste jogo (entrou depois de começar). */
export function telaQse(
  state: QseState,
  jogador: number,
  cores: Cores = {},
  timer: TimerOnline | null = null,
): TelaQse | null {
  const dono = state.players.find(({ id }) => id === jogador);
  if (!dono) return null;
  const pintar = pintor(cores);
  const base = {
    tela: 'quem-sou-eu' as const,
    nome: dono.name,
    ...corDoLobby(cores[jogador]),
  };

  if (state.phase === 'escrever') {
    const par = writingPair(state, jogador);
    const surpresa = par !== null && state.assignment?.mode === 'hidden';
    const escolhidos = writtenCharacters(state, [jogador]);
    return {
      ...base,
      fase: {
        tipo: 'escrever',
        passo: state.players.indexOf(dono),
        alvo: par && (surpresa ? ALVO_SURPRESA : pintar(par.target)),
        ...(surpresa && { surpresa: true }),
        faltam: pendingWriters(state).map(pintar),
        ...(escolhidos && {
          escolhidos: escolhidos.map(({ player, character }) => ({
            jogador: pintar(player),
            personagem: character,
          })),
        }),
      },
    };
  }

  const colocacao = colocadosDe(state, cores);
  if (state.phase === 'fim') return { ...base, fase: { tipo: 'fim', colocacao } };

  const vez = currentQsePlayer(state);
  const proximo = nextQsePlayer(state);
  return {
    ...base,
    fase: {
      tipo: 'jogo',
      vez: vez && pintar(vez),
      minhaVez: vez?.id === jogador,
      ...(proximo && { proximo: pintar(proximo) }),
      naRoda: naRodaDe(state, [jogador], cores),
      acertaram: colocacao,
      ...(vez && { rodada: qseRound(state), ultimaRodada: isLastQseRound(state) }),
      ...(vez && timer && { timer }),
      ...(vez?.id === jogador && { jogada: state.moves }),
    },
  };
}

/**
 * QSE-07.2: o celular do host fica na mão dele, então esconde sempre o personagem do host. O de
 * quem está na vez só aparece se esse jogador acompanha pelo próprio aparelho.
 */
export function escondidosNoHost(
  state: QseState,
  hostId: number,
  conectados: readonly number[],
): number[] {
  const vez = currentQsePlayer(state)?.id;
  return vez === undefined || vez === hostId || conectados.includes(vez) ? [hostId] : [hostId, vez];
}

/** QSE-07.8: a lista do convidado (QSE-07.12) no celular do host, sem os personagens escondidos. */
export function listaNoHost(
  state: QseState,
  hostId: number,
  conectados: readonly number[],
  cores: Cores = {},
): { naRoda: NaRoda[]; acertaram: Colocado[] } {
  return {
    naRoda: naRodaDe(state, escondidosNoHost(state, hostId, conectados), cores),
    acertaram: colocadosDe(state, cores),
  };
}

/**
 * QSE-07.3: enquanto espera os aparelhos, o celular do host esconde o personagem dele e o de quem
 * não tem aparelho. `ultimoAqui`, o último a escrever neste celular, ainda pode estar com ele na
 * mão, mesmo que tenha entrado na sala enquanto digitava.
 */
export function escondidosNaEspera(
  state: QseState,
  hostId: number,
  vinculados: readonly number[],
  ultimoAqui: number | null,
): number[] {
  return state.players
    .map(({ id }) => id)
    .filter((id) => id === hostId || id === ultimoAqui || !vinculados.includes(id));
}

/** QSE-07.4: todos, fora o host, veem os personagens no próprio aparelho. */
export function todosNoProprioAparelho(
  state: QseState,
  hostId: number,
  conectados: readonly number[],
): boolean {
  return state.players.every(({ id }) => id === hostId || conectados.includes(id));
}

export type MensagemQse = { acao: 'quem-sou-eu'; passo: number; texto: string };

export function mensagemQse(passo: number, texto: string): MensagemQse {
  return { acao: 'quem-sou-eu', passo, texto };
}

/** RF-14.13: o host confere o personagem recebido. `null` se não for uma mensagem do jogo. */
export function lerMensagemQse(dados: unknown): MensagemQse | null {
  if (!objeto(dados) || dados.acao !== 'quem-sou-eu') return null;
  const { passo, texto } = dados;
  if (!natural(passo) || typeof texto !== 'string') return null;
  const limpo = cleanCharacter(texto);
  return limpo ? mensagemQse(passo, limpo) : null;
}

/** QSE-07.3: cada um escreve uma vez, em qualquer ordem; repetido ou atrasado não conta. */
export function podeEscrever(state: QseState, jogador: number, passo: number): boolean {
  return state.players[passo]?.id === jogador && writingPair(state, jogador) !== null;
}

export type MensagemPassarQse = { acao: 'quem-sou-eu-passar'; jogada: number };

export function mensagemPassarQse(jogada: number): MensagemPassarQse {
  return { acao: 'quem-sou-eu-passar', jogada };
}

/** RF-14.13: `null` se não for o pedido de passar a vez. */
export function lerMensagemPassarQse(dados: unknown): MensagemPassarQse | null {
  if (!objeto(dados) || dados.acao !== 'quem-sou-eu-passar') return null;
  return natural(dados.jogada) ? mensagemPassarQse(dados.jogada) : null;
}

/** QSE-07.11: só quem está na vez a passa, e só a vez que ele via ao tocar. */
export function podePassar(state: QseState, jogador: number, jogada: number): boolean {
  return state.moves === jogada && currentQsePlayer(state)?.id === jogador;
}

function lerJogador(valor: unknown): JogadorLobby | null {
  if (!objeto(valor) || !Number.isSafeInteger(valor.id) || typeof valor.name !== 'string') {
    return null;
  }
  return { id: valor.id as number, name: valor.name, ...corDoLobby(valor.cor) };
}

function lerLista<T>(valor: unknown, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(valor)) return null;
  const itens: T[] = [];
  for (const bruto of valor as unknown[]) {
    const item = ler(bruto);
    if (item === null) return null;
    itens.push(item);
  }
  return itens;
}

function lerNaRoda(valor: unknown): NaRoda | null {
  if (!objeto(valor)) return null;
  const jogador = lerJogador(valor.jogador);
  const { personagem } = valor;
  if (!jogador || (personagem !== null && typeof personagem !== 'string')) return null;
  return { jogador, personagem };
}

function lerColocado(valor: unknown): Colocado | null {
  if (!objeto(valor)) return null;
  const jogador = lerJogador(valor.jogador);
  const { posicao, personagem, perdeu, rodada, segundos } = valor;
  if (
    !jogador ||
    (posicao !== null && !natural(posicao)) ||
    typeof personagem !== 'string' ||
    typeof perdeu !== 'boolean'
  ) {
    return null;
  }
  return {
    posicao,
    jogador,
    personagem,
    perdeu,
    ...(natural(rodada) && natural(segundos) && { rodada, segundos }),
  };
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaQse(dados: Record<string, unknown>): TelaQse | null {
  const { nome, fase } = dados;
  if (dados.tela !== 'quem-sou-eu' || typeof nome !== 'string' || !objeto(fase)) return null;
  const base = { tela: 'quem-sou-eu' as const, nome, ...corDoLobby(dados.cor) };
  if (fase.tipo === 'escrever') {
    // Host com app anterior: escreve um por vez e manda só `quem`.
    const faltam = lerLista(fase.faltam ?? [fase.quem], lerJogador);
    const alvo = fase.alvo === null ? null : lerJogador(fase.alvo);
    if (!faltam || !natural(fase.passo) || (fase.alvo !== null && !alvo)) return null;
    const escolhidos = lerLista(fase.escolhidos, lerNaRoda);
    return {
      ...base,
      fase: {
        tipo: 'escrever',
        passo: fase.passo,
        alvo,
        ...(alvo && fase.surpresa === true && { surpresa: true }),
        faltam,
        ...(escolhidos && { escolhidos }),
      },
    };
  }
  if (fase.tipo === 'jogo') {
    const vez = fase.vez === null ? null : lerJogador(fase.vez);
    const proximo = fase.proximo === undefined ? undefined : lerJogador(fase.proximo);
    const naRoda = lerLista(fase.naRoda, lerNaRoda);
    const acertaram = lerLista(fase.acertaram, lerColocado);
    if (
      (fase.vez !== null && !vez) ||
      typeof fase.minhaVez !== 'boolean' ||
      proximo === null ||
      !naRoda ||
      !acertaram
    ) {
      return null;
    }
    const { minhaVez, rodada, ultimaRodada, jogada } = fase;
    const timer = lerTimer(fase.timer);
    return {
      ...base,
      fase: {
        tipo: 'jogo',
        vez,
        minhaVez,
        ...(proximo && { proximo }),
        naRoda,
        acertaram,
        ...(natural(rodada) && { rodada, ultimaRodada: ultimaRodada === true }),
        ...(timer && { timer }),
        ...(minhaVez && natural(jogada) && { jogada }),
      },
    };
  }
  if (fase.tipo === 'fim') {
    const colocacao = lerLista(fase.colocacao, lerColocado);
    return colocacao && { ...base, fase: { tipo: 'fim', colocacao } };
  }
  return null;
}
