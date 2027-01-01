import type { ButtonIconName } from '@/components/primary-button';
import { isSecretPlace } from '@/domain/impostor';
import {
  CUSTOM,
  FODINHA,
  FORBIDDEN_WORD,
  IMPOSTOR,
  MIME_GAME,
  MY_TOP_5,
  MOST_LIKELY_GAME,
  PHRASE_GAME,
  QUEM_SOU_EU,
  SECRET_ORDER_GAME,
  SECRET_ROLES,
  STOP,
  type PresetConfig,
} from '@/domain/preset';
import { gameKey } from '@/domain/ranking';

/** Ícone de cada jogo pronto no seletor da Partida offline e da online (RF-10.14). */
export const GAME_ICONS: Readonly<Record<number, ButtonIconName | undefined>> = {
  [CUSTOM]: 'scoreboard-outline',
  [IMPOSTOR]: 'incognito',
  [FODINHA]: 'cards-spade',
  [QUEM_SOU_EU]: 'account-question-outline',
  [STOP]: 'hand-back-left-outline',
  [FORBIDDEN_WORD]: 'message-off-outline',
  [SECRET_ROLES]: 'card-account-details-outline',
  [SECRET_ORDER_GAME]: 'sort-numeric-ascending',
  [PHRASE_GAME]: 'comment-quote-outline',
  [MY_TOP_5]: 'podium',
  [MOST_LIKELY_GAME]: 'account-group-outline',
  [MIME_GAME]: 'human-handsup',
};

/** Presets de exemplo, reconhecidos pelo nome (`gameKey`). */
const PRESET_ICONS: Readonly<Record<string, ButtonIconName | undefined>> = {
  truco: 'cards-club',
  tranca: 'cards-diamond',
  copas: 'cards-heart',
  mimica: 'human-handsup',
};

export function presetIcon({ name, config }: { name: string; config: PresetConfig }) {
  if (config.impostor) {
    return isSecretPlace(config.impostor) ? 'map-marker-question-outline' : 'incognito';
  }
  if (config.fodinha) return 'cards-spade';
  return PRESET_ICONS[gameKey(name)] ?? 'cards-playing-outline';
}
