/**
 * Paleta do app nos modos claro e escuro (RNF-06, RNF-11). Cada cor tem um significado:
 * `accent` (azul) é a ação principal, `danger` (vermelho) encerra, apaga ou indica erro,
 * `warning` (âmbar) zera algo que dá para refazer e `success` (verde) mostra resultado.
 * Texto sobre cor cheia tem contraste de pelo menos 4,5:1 nos dois modos.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    accent: '#1A73D9',
    onAccent: '#ffffff',
    danger: '#D93036',
    warning: '#B7791F',
    success: '#18794E',
    border: '#D9D9E0',
    /** Botão secundário (tem cor, para não se confundir com texto ou aviso) e texto em azul. */
    accentSoft: '#E3F0FD',
    onAccentSoft: '#1565C0',
    /** Botão de ação que encerra ou apaga algo. */
    dangerSoft: '#FDE8E8',
    onDangerSoft: '#C22B30',
    /** Botão de ação que zera algo que dá para refazer (ex.: Zerar). */
    warningSoft: '#FFF4D6',
    onWarningSoft: '#8A5A00',
    /** Faixa de resultado. */
    successSoft: '#E5F6EA',
    onSuccessSoft: '#123D1F',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    accent: '#1F6FD1',
    onAccent: '#ffffff',
    danger: '#DC3E42',
    warning: '#F5B83D',
    success: '#3DD68C',
    border: '#3A3D42',
    accentSoft: '#13304D',
    onAccentSoft: '#8EC5FA',
    dangerSoft: '#3D1719',
    onDangerSoft: '#FF8F93',
    warningSoft: '#3A2C0B',
    onWarningSoft: '#FFD27A',
    successSoft: '#163323',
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
  neutralFill: '#4B5563',
  fill: ['#1D4ED8', '#C2410C', '#0F766E', '#A16207', '#BE185D', '#15803D', '#7E22CE', '#B91C1C'],
  line: {
    light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  },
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

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});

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
  /** Botões grandes e médios. */
  button: 16,
  /** Cartões, linhas de lista e áreas que agrupam conteúdo. */
  card: 16,
  /** Diálogos e cartões em destaque, como o do segredo. */
  panel: 24,
  /** Campos de texto, trilhos de escolha e linhas compactas. */
  field: 12,
  /** Botões só com ícone. */
  iconButton: 10,
  /** Faixa de resultado. */
  notice: 10,
  /** Destaques pequenos dentro de um cartão. */
  small: 8,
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
