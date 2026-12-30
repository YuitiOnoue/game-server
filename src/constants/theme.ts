/**
 * Paleta do app nos modos claro e escuro (RNF-06, RNF-11). Cada cor tem um significado:
 * `accent` (azul) é a ação principal, `danger` (vermelho) encerra, apaga ou indica erro,
 * `warning` (âmbar) zera algo que dá para refazer e `success` (verde) mostra resultado.
 * Texto sobre cor cheia tem contraste de pelo menos 4,5:1 nos dois modos.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#10233D',
    background: '#EAF2FC',
    /** Cartões, campos e outras peças sobre o fundo. */
    backgroundElement: '#ffffff',
    backgroundSelected: '#DCE7F4',
    textSecondary: '#4E6079',
    accent: '#1A73D9',
    /** Borda de baixo do botão, que dá a espessura de ficha. */
    accentEdge: '#1257A8',
    onAccent: '#ffffff',
    /** Texto e borda de erro. */
    danger: '#C4262D',
    /** Botão cheio que confirma um encerramento ou uma exclusão, com `onAccent` por cima. */
    dangerFill: '#D93036',
    dangerEdge: '#A01F25',
    warning: '#B7791F',
    success: '#18794E',
    border: '#C3D3E6',
    /** Botão secundário (tem cor, para não se confundir com texto ou aviso) e texto em azul. */
    accentSoft: '#D3E6FB',
    accentSoftEdge: '#AFCDEE',
    onAccentSoft: '#0F56A6',
    /** Carta branca dos menus, com texto em `onAccentSoft`. */
    playingCard: '#ffffff',
    playingCardEdge: '#BDD2EA',
    /** Botão de ação que encerra ou apaga algo. */
    dangerSoft: '#FDE0E0',
    dangerSoftEdge: '#F2B9BB',
    onDangerSoft: '#B3242A',
    /** Botão de ação que zera algo que dá para refazer (ex.: Zerar). */
    warningSoft: '#FFEDC2',
    warningSoftEdge: '#EBCB85',
    onWarningSoft: '#7D5200',
    /** Faixa de resultado. */
    successSoft: '#D5F1DF',
    onSuccessSoft: '#123D1F',
  },
  dark: {
    text: '#ffffff',
    background: '#0B1522',
    backgroundElement: '#17263A',
    backgroundSelected: '#263A52',
    textSecondary: '#A9BAD0',
    accent: '#1F6FD1',
    accentEdge: '#124887',
    onAccent: '#ffffff',
    danger: '#FF8A8D',
    dangerFill: '#CF353A',
    dangerEdge: '#98262A',
    warning: '#F5B83D',
    success: '#3DD68C',
    border: '#34495F',
    accentSoft: '#1B3B5E',
    accentSoftEdge: '#102840',
    onAccentSoft: '#A5D0FB',
    playingCard: '#22374F',
    playingCardEdge: '#101E2F',
    dangerSoft: '#4A1A1D',
    dangerSoftEdge: '#2F0F11',
    onDangerSoft: '#FF9FA2',
    warningSoft: '#453409',
    warningSoftEdge: '#2B2005',
    onWarningSoft: '#FFD27A',
    successSoft: '#163F2A',
    onSuccessSoft: '#C3F0D2',
  },
} as const;

/**
 * Cores de jogador (RNF-11): o mesmo conjunto de 8 matizes, na mesma ordem, em todo o
 * app (azul, laranja, verde-água, âmbar, rosa, verde, roxo, vermelho), escolhido para
 * continuar distinguível por quem tem daltonismo.
 * - `fill`: fundo com texto branco por cima (roleta, dedos na tela), contraste ≥ 4,5:1.
 * - `line`: faixas do placar e do fechamento da rodada, e linhas do gráfico, um tom por modo.
 */
export const PlayerColors = {
  /** Tom cheio, com contraste para letra branca: peões, vez atual, roleta e campainha. */
  neutralFill: '#4B5563',
  neutralEdge: '#343C47',
  onFill: '#ffffff',
  fill: ['#1D4ED8', '#C2410C', '#0F766E', '#A16207', '#BE185D', '#15803D', '#7E22CE', '#B91C1C'],
  /** Borda de baixo de uma peça com a cor de `fill` na mesma posição. */
  fillEdge: [
    '#14389C',
    '#8E2F08',
    '#0A514C',
    '#704404',
    '#861342',
    '#0E5A2B',
    '#591893',
    '#821313',
  ],
  line: {
    light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  },
} as const;

/** Dado e fichas da tela inicial: as mesmas cores nos dois temas. */
export const HomePiecesColors = {
  die: '#ffffff',
  dieEdge: '#C4D7ED',
  pip: '#1A73D9',
  chipA: PlayerColors.fill[1],
  chipAEdge: PlayerColors.fillEdge[1],
  chipB: PlayerColors.fill[2],
  chipBEdge: PlayerColors.fillEdge[2],
} as const;

/** Imagem de resultado para compartilhar: as mesmas cores em qualquer tema do aparelho. */
export const ResultImageColors = {
  background: '#0B1D33',
  text: '#ffffff',
  textSecondary: '#C4D3E4',
  game: '#8EC5FA',
  line: '#24405F',
  highlight: '#0F3B3A',
  highlightLabel: '#C3F0D2',
  highlightValue: '#3DD68C',
  icon: '#1A73D9',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Letra do app, a Fredoka (RNF-11), nos pesos 500 e 600. No aparelho ela vem dentro do app
 * (`expo-font` no `app.json`); na web, de `src/utils/load-font.web.ts`. O que ela não desenha,
 * como setas, sai na letra do sistema.
 */
export const Fonts = {
  app: Platform.select({ web: 'Fredoka, system-ui, sans-serif', default: 'Fredoka' }),
  mono: Platform.select({ ios: 'ui-monospace', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * Cantos por tipo de peça (RNF-11). Tela nova usa um destes nomes, nunca um número solto; só
 * desenhos com medida própria (bolinha, círculo, caixa de marcar) calculam o canto deles.
 */
export const Radius = {
  /** Botões grandes e médios: ficha, com as pontas redondas. */
  button: 999,
  /** Botões com o ícone em cima do texto. */
  tile: 28,
  /** Cartões, linhas de lista e áreas que agrupam conteúdo. */
  card: 28,
  /** Cartas dos menus. */
  playingCard: 20,
  /** Diálogos e cartões em destaque, como o do segredo. */
  panel: 36,
  /** Campos de texto, trilhos de escolha e linhas compactas. */
  field: 20,
  /** Botões só com ícone, redondos. */
  iconButton: 22,
  /** Faixa de resultado. */
  notice: 20,
  /** Destaques pequenos dentro de um cartão. */
  small: 14,
  /** Etiquetas e chips, com as pontas totalmente redondas. */
  pill: 999,
} as const;

export const MaxContentWidth = 800;

/**
 * Conteúdo rolável das telas: largura máxima centralizada e margem padrão (RNF-06).
 * Use com `...ScreenContent` no `contentContainerStyle` e acrescente o `gap` da tela.
 */
export const ScreenContent = {
  width: '100%',
  maxWidth: MaxContentWidth,
  alignSelf: 'center',
  padding: Spacing.four,
} as const;
