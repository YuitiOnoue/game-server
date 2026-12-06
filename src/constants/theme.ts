/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    accent: '#208AEF',
    onAccent: '#ffffff',
    danger: '#D93036',
    success: '#18794E',
    border: '#D9D9E0',
    /** Botão secundário: tem cor, para não se confundir com texto ou aviso. */
    accentSoft: '#E3F0FD',
    onAccentSoft: '#1570C9',
    /** Botão de ação que encerra ou apaga algo. */
    dangerSoft: '#FDE8E8',
    onDangerSoft: '#C22B30',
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
    accent: '#3C9CF5',
    onAccent: '#ffffff',
    danger: '#FF6369',
    success: '#3DD68C',
    border: '#3A3D42',
    accentSoft: '#13304D',
    onAccentSoft: '#8EC5FA',
    dangerSoft: '#3D1719',
    onDangerSoft: '#FF8F93',
    successSoft: '#163323',
    onSuccessSoft: '#C3F0D2',
  },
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
