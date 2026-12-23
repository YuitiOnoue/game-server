import type { MatchConfig, MatchSettingsChange } from './match';
import type { StartOrder, UtilityShortcut } from './preset';
import type { ScoreBy, TieBreak, WinCondition } from './scoring';
import type { MatchTimer } from './timer';
import { DEFAULT_ORDER_VIEW, hasTurns, type OrderView, type TurnUnit } from './turns';

type EndType = WinCondition['end']['type'];

export const MAX_END_VALUE = 9999;

export const DEFAULT_MATCH_TIMER: MatchTimer = {
  seconds: 60,
  onExpire: 'alert',
  alert: { vibrate: true, sound: true },
};

/** Estado do formulário da partida. A meta fica como texto enquanto é digitada. */
export type MatchForm = {
  turnUnit: TurnUnit;
  reverse: boolean;
  skip: boolean;
  eliminate: boolean;
  order: StartOrder;
  orderView: OrderView;
  scoreBy: ScoreBy;
  allowNegative: boolean;
  adjustOnClose: boolean;
  winner: WinCondition['winner'];
  endType: EndType;
  endValue: string;
  tie: TieBreak;
  timerOn: boolean;
  timer: MatchTimer;
  /** Perguntar se acertou ao passar a vez (RF-05.12). */
  hitOn: boolean;
  hitPoints: number;
  /** Oferecer fechar a rodada na última vez (RF-03.10). */
  offerCloseRound: boolean;
  shortcuts: UtilityShortcut[];
  groupWords?: number;
};

export const MAX_HIT_POINTS = 99;

/**
 * Dá para perguntar se acertou (RF-05.12)? Na vez por time com placar por jogador
 * não há a quem dar o ponto.
 */
export const canAskHit = (form: Pick<MatchForm, 'turnUnit' | 'scoreBy'>) =>
  hasTurns(form.turnUnit) && !(form.turnUnit === 'team' && form.scoreBy === 'player');

/** Formulário a partir de uma configuração (partida livre ou preset, RF-10.4). */
export function formFromConfig(match: MatchConfig, order: StartOrder): MatchForm {
  const end = match.scoring.win.end;
  return {
    turnUnit: match.turnUnit,
    reverse: match.rules.reverse,
    skip: match.rules.skip,
    eliminate: match.rules.eliminate,
    order,
    orderView: match.orderView ?? DEFAULT_ORDER_VIEW,
    scoreBy: match.scoring.by,
    adjustOnClose: !!match.adjustOnClose,
    allowNegative: match.scoring.allowNegative,
    winner: match.scoring.win.winner,
    endType: end.type,
    endValue:
      end.type === 'score' ? String(end.target) : end.type === 'rounds' ? String(end.count) : '12',
    tie: match.scoring.tie,
    timerOn: !!match.timer,
    timer: match.timer ?? DEFAULT_MATCH_TIMER,
    hitOn: !!match.hitPoints,
    hitPoints: match.hitPoints ?? 1,
    offerCloseRound: !!match.offerCloseRound,
    shortcuts: match.shortcuts ?? [],
    groupWords: match.groupWords,
  };
}

/** Meta digitada é válida? (1 a 9999; não se aplica ao fim manual). */
export function endValueOf(form: Pick<MatchForm, 'endType' | 'endValue'>): number | null {
  if (form.endType === 'manual') return 0;
  if (!/^\d+$/.test(form.endValue)) return null;
  const value = Number(form.endValue);
  return Number.isInteger(value) && value >= 1 && value <= MAX_END_VALUE ? value : null;
}

/** Fim da partida a partir do tipo e da meta digitada (RF-05.3). */
export function endOf(type: EndType, value: number): WinCondition['end'] {
  if (type === 'score') return { type: 'score', target: value };
  if (type === 'rounds') return { type: 'rounds', count: value };
  return { type: 'manual' };
}

/** Configuração da partida a partir do formulário. */
export function configFromForm(form: MatchForm): MatchConfig {
  // Sem turno (RF-03.8): sem regras de turno nem timer por turno.
  const turns = hasTurns(form.turnUnit);
  return {
    turnUnit: form.turnUnit,
    rules: turns
      ? { reverse: form.reverse, skip: form.skip, eliminate: form.eliminate }
      : { reverse: false, skip: false, eliminate: false },
    scoring: {
      by: form.scoreBy,
      allowNegative: form.allowNegative,
      tie: form.tie,
      win: { winner: form.winner, end: endOf(form.endType, endValueOf(form) ?? 1) },
    },
    ...(turns && form.timerOn ? { timer: form.timer } : {}),
    ...(turns && form.orderView !== DEFAULT_ORDER_VIEW ? { orderView: form.orderView } : {}),
    ...(canAskHit(form) && form.hitOn ? { hitPoints: form.hitPoints } : {}),
    ...(form.adjustOnClose ? { adjustOnClose: true } : {}),
    ...(turns && form.offerCloseRound ? { offerCloseRound: true } : {}),
    shortcuts: [...form.shortcuts],
    ...(form.shortcuts.includes('palavras') && form.groupWords !== undefined
      ? { groupWords: form.groupWords }
      : {}),
  };
}

/** Valores significativos do formulário. Rótulos e ordem dos atalhos são de apresentação. */
export function matchFormSnapshot(form: MatchForm, config = configFromForm(form)) {
  return {
    config: { ...config, shortcuts: [...(config.shortcuts ?? [])].sort() },
    order: form.order,
    // Uma meta inválida precisa continuar detectável mesmo se a conversão usar o padrão.
    valid: endValueOf(form) !== null,
  };
}

export function settingsChangeFromForm(
  turnUnit: TurnUnit,
  form: Pick<
    MatchForm,
    'timer' | 'timerOn' | 'orderView' | 'adjustOnClose' | 'endType' | 'endValue'
  >,
): MatchSettingsChange | null {
  const target = endValueOf(form);
  if (target === null) return null;
  return {
    adjustOnClose: form.adjustOnClose,
    ...(hasTurns(turnUnit)
      ? { timer: form.timerOn ? form.timer : null, orderView: form.orderView }
      : {}),
    ...(form.endType === 'manual' ? {} : { end: endOf(form.endType, target) }),
  };
}
