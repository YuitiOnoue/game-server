/**
 * "Quem sou eu?" no modo online (QSE-07, docs/requisitos/jogos/quem-sou-eu.md): cada aparelho
 * mostra os personagens dos outros, nunca o do dono. O jogo continua no host, com as regras de
 * `src/domain/quem-sou-eu.ts`; aqui só se decide a tela de cada um (RF-14.8).
 */
import {
  cleanCharacter,
  currentQsePlayer,
  nextQsePlayer,
  playersInPlay,
  qsePlacement,
  writingPair,
  type QsePlayer,
  type QseState,
} from '../quem-sou-eu';
import { corDoLobby } from './impostor';
import type { JogadorLobby } from './lobby';

/** `personagem` é `null` só para o dono do aparelho, enquanto ele não acertou. */
type NaRoda = { jogador: JogadorLobby; personagem: string | null };
type Colocado = { posicao: number; jogador: JogadorLobby; personagem: string; perdeu: boolean };

export type TelaQse = {
  tela: 'quem-sou-eu';
  nome: string;
  cor?: number;
  fase:
    /** QSE-07.3: `alvo` só para quem está escrevendo; os outros esperam `quem`. */
    | { tipo: 'escrever'; passo: number; quem: JogadorLobby; alvo: JogadorLobby | null }
    /** QSE-07.1: `vez` é `null` enquanto o host ainda distribui os personagens. */
    | {
        tipo: 'jogo';
        vez: JogadorLobby | null;
        minhaVez: boolean;
        /** QSE-04.6: falta na distribuição e com o host num app mais antigo. */
        proximo?: JogadorLobby;
        naRoda: NaRoda[];
        acertaram: Colocado[];
      }
    | { tipo: 'fim'; colocacao: Colocado[] };
};

type Cores = Readonly<Partial<Record<number, number>>>;

/** Tela de um jogador. `null` se ele não está neste jogo (entrou depois de começar). */
export function telaQse(state: QseState, jogador: number, cores: Cores = {}): TelaQse | null {
  const dono = state.players.find(({ id }) => id === jogador);
  if (!dono) return null;
  const pintar = ({ id, name }: QsePlayer): JogadorLobby => ({
    id,
    name,
    ...corDoLobby(cores[id]),
  });
  const base = {
    tela: 'quem-sou-eu' as const,
    nome: dono.name,
    ...corDoLobby(cores[jogador]),
  };

  const par = writingPair(state);
  if (par) {
    return {
      ...base,
      fase: {
        tipo: 'escrever',
        passo: state.step,
        quem: pintar(par.writer),
        alvo: par.writer.id === jogador ? pintar(par.target) : null,
      },
    };
  }

  const colocacao = qsePlacement(state).map((r) => ({
    posicao: r.position,
    jogador: pintar(r.player),
    personagem: r.character,
    perdeu: r.lost,
  }));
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
      naRoda: playersInPlay(state).map((p) => ({
        jogador: pintar(p),
        personagem: p.id === jogador ? null : (state.characters[p.id] ?? ''),
      })),
      acertaram: colocacao,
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

/** QSE-07.3: só vale o personagem de quem está escrevendo agora; repetido ou atrasado não conta. */
export function podeEscrever(state: QseState, jogador: number, passo: number): boolean {
  return state.step === passo && writingPair(state)?.writer.id === jogador;
}

const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null;
const natural = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;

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
  const { posicao, personagem, perdeu } = valor;
  if (
    !jogador ||
    !natural(posicao) ||
    typeof personagem !== 'string' ||
    typeof perdeu !== 'boolean'
  ) {
    return null;
  }
  return { posicao, jogador, personagem, perdeu };
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaQse(dados: Record<string, unknown>): TelaQse | null {
  const { nome, fase } = dados;
  if (dados.tela !== 'quem-sou-eu' || typeof nome !== 'string' || !objeto(fase)) return null;
  const base = { tela: 'quem-sou-eu' as const, nome, ...corDoLobby(dados.cor) };
  if (fase.tipo === 'escrever') {
    const quem = lerJogador(fase.quem);
    const alvo = fase.alvo === null ? null : lerJogador(fase.alvo);
    if (!quem || !natural(fase.passo) || (fase.alvo !== null && !alvo)) return null;
    return { ...base, fase: { tipo: 'escrever', passo: fase.passo, quem, alvo } };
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
    return {
      ...base,
      fase: {
        tipo: 'jogo',
        vez,
        minhaVez: fase.minhaVez,
        ...(proximo && { proximo }),
        naRoda,
        acertaram,
      },
    };
  }
  if (fase.tipo === 'fim') {
    const colocacao = lerLista(fase.colocacao, lerColocado);
    return colocacao && { ...base, fase: { tipo: 'fim', colocacao } };
  }
  return null;
}
