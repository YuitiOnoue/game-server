import type { ButtonIconName } from '@/components/primary-button';
import type { UtilityShortcut } from '@/domain/preset';

/**
 * Ícone de cada utilitário (RNF-06): o mesmo no menu da sessão e nos atalhos
 * da partida.
 */
export const UTILITY_ICONS: Record<UtilityShortcut, ButtonIconName> = {
  dados: 'dice-multiple',
  roleta: 'chart-pie',
  timer: 'timer-outline',
  contadores: 'counter',
  dedos: 'gesture-tap',
  palavras: 'card-text-outline',
};
