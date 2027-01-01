/**
 * Nome e resumo de cada jogo da Partida online: a mesma explicação aparece ao escolher o jogo, no
 * celular do host, e nos aparelhos dos convidados (RF-14.17). O resumo não pode citar a configuração
 * escolhida, que às vezes dá pistas (RF-14.8), fora a do Local secreto. TypeScript puro.
 */
import {
  FORBIDDEN_WORD,
  IMPOSTOR,
  MIME_GAME,
  MY_TOP_5,
  MOST_LIKELY_GAME,
  PHRASE_GAME,
  QUEM_SOU_EU,
  SECRET_ROLES,
  SECRET_ORDER_GAME,
  STOP,
} from './preset';

export type GuidedGame =
  | 'impostor'
  /** Preset do Impostor com descrição própria (LOC-09). */
  | 'local-secreto'
  | 'quem-sou-eu'
  | 'stop'
  | 'palavra-proibida'
  | 'funcoes-secretas'
  | 'ordem-secreta'
  | 'adivinhe-a-frase'
  | 'meu-top-5'
  | 'quem-e-mais-provavel'
  | 'mimica';

type Guide = {
  name: string;
  /** Com cada um no próprio celular. */
  summary: string;
  /** Com um celular para todos. Ausente nos jogos que só existem na Partida online. */
  oneDevice?: string;
};

export const GAME_GUIDES: Record<GuidedGame, Guide> = {
  impostor: {
    name: 'Impostor',
    summary:
      'Todos recebem no próprio celular a mesma palavra secreta, menos o impostor. Cada um dá uma dica em voz alta, e o grupo vota em quem acha que é o impostor. O grupo vence se eliminar os impostores.',
    oneDevice:
      'Os inocentes recebem a mesma palavra secreta. Cada um dá uma dica em voz alta. O grupo debate e vota em quem acha que é impostor.',
  },
  'local-secreto': {
    name: 'Local secreto',
    summary:
      'Todos recebem no próprio celular o mesmo lugar secreto, menos o impostor. Façam perguntas uns aos outros sobre o lugar, em voz alta, e votem em quem acham que é o impostor. Ele vence se descobrir o lugar ou se não for pego.',
    oneDevice:
      'Todos recebem o mesmo lugar secreto, menos o impostor. Façam perguntas uns aos outros sobre o lugar, em voz alta, e votem em quem acham que é o impostor. Ele vence se descobrir o lugar ou se não for pego.',
  },
  'quem-sou-eu': {
    name: 'Quem sou eu?',
    summary:
      'No celular, você vê só os personagens dos outros. Na sua vez, faça perguntas de sim ou não. Acertou? Saia da roda. Quem acerta em menos rodadas fica na frente. Na mesma rodada, vale o menor tempo total.',
    oneDevice:
      'Todos veem quem você é, menos você. Na sua vez, faça perguntas de sim ou não. Acertou? Saia da roda. Quem acerta em menos rodadas fica na frente. Na mesma rodada, vale o menor tempo total.',
  },
  stop: {
    name: 'Stop',
    summary:
      'O app sorteia uma letra, e cada um escreve no próprio celular uma palavra por categoria. Quem termina primeiro toca em "Stop!", e todos param. Resposta única vale mais que repetida, e ganha quem tiver mais pontos.',
    oneDevice:
      'Com a letra sorteada, escreva no papel uma palavra por categoria. Quem terminar primeiro grita “Stop!”',
  },
  'palavra-proibida': {
    name: 'Palavra proibida',
    summary:
      'Quem está na vez vê a palavra no próprio celular e a descreve sem falar nenhuma das proibidas. Com times, só o time dele adivinha, e cada acerto vale 1 ponto. Sem times, todos adivinham, e ganham 1 ponto quem acertou e quem descreveu.',
    oneDevice:
      'Descreva a palavra para seu time sem dizer as proibidas. Cada acerto vale 1 ponto até o tempo acabar.',
  },
  'funcoes-secretas': {
    name: 'Funções secretas',
    summary:
      'O app sorteia uma função para cada jogador, e cada um vê só a sua, no próprio celular. Não mostre a ninguém: o grupo conduz o jogo, e o host revela todas no fim.',
    oneDevice: 'O app sorteia uma função para cada jogador, e cada um vê só a sua.',
  },
  'ordem-secreta': {
    name: 'Ordem Secreta',
    summary:
      'Cada jogador vê seu número em segredo no próprio celular ou no do host. Deem dicas em voz alta e organizem os nomes do menor número para o maior. Se a opção de troca estiver ligada, depois de revelar o primeiro, o grupo pode trocar dois nomes ainda ocultos uma vez.',
    oneDevice:
      'Cada jogador recebe um número secreto e dá uma dica em voz alta. O grupo tenta pôr os nomes em ordem do menor número para o maior.',
  },
  'adivinhe-a-frase': {
    name: 'Adivinhe a frase',
    summary:
      'O grupo escreve frases e vota na melhor para o jogador da vez adivinhar. A frase aparece no celular de todos, menos no dele, e o grupo dá dicas em voz alta. Não vale pontos: no fim, todos veem as frases e os tempos.',
  },
  'meu-top-5': {
    name: 'Meu top 5',
    summary:
      'Cada um escreve 5 itens sobre o tema. Na sua vez, ordene em segredo a lista de outra pessoa. O grupo tenta adivinhar a ordem. Cada posição certa vale ponto, e ganha quem tiver mais.',
  },
  'quem-e-mais-provavel': {
    name: 'Quem é mais provável?',
    summary:
      'Cada um escreve uma pergunta ou usa uma das sugestões. Depois, a cada pergunta, todos votam em segredo numa pessoa do grupo. Quem votar em qualquer um dos mais votados ganha um ponto.',
  },
  mimica: {
    name: 'Mímica',
    summary:
      'Quem está na vez segura para ver a palavra no próprio celular e faz a mímica sem falar. Com times, só o time dele adivinha, e cada acerto vale 1 ponto. Sem times, todos adivinham, e ganham 1 ponto quem acertou e quem fez a mímica.',
  },
};

/** Resumo do jogo na Partida online ou, com `oneDevice`, na offline. */
export function gameSummary(game: GuidedGame, oneDevice = false): string {
  const { summary, oneDevice: shared } = GAME_GUIDES[game];
  return oneDevice ? (shared ?? summary) : summary;
}

const BY_OPTION: Partial<Record<number, GuidedGame>> = {
  [IMPOSTOR]: 'impostor',
  [QUEM_SOU_EU]: 'quem-sou-eu',
  [STOP]: 'stop',
  [FORBIDDEN_WORD]: 'palavra-proibida',
  [SECRET_ROLES]: 'funcoes-secretas',
  [SECRET_ORDER_GAME]: 'ordem-secreta',
  [PHRASE_GAME]: 'adivinhe-a-frase',
  [MY_TOP_5]: 'meu-top-5',
  [MOST_LIKELY_GAME]: 'quem-e-mais-provavel',
  [MIME_GAME]: 'mimica',
};

/** Jogo pronto de uma opção do seletor. Presets ficam de fora. */
export function guidedGameOf(option: number): GuidedGame | null {
  return BY_OPTION[option] ?? null;
}

export function isGuidedGame(value: unknown): value is GuidedGame {
  return typeof value === 'string' && Object.hasOwn(GAME_GUIDES, value);
}
