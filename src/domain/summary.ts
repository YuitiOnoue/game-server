/**
 * Resumo ao encerrar a sessão (docs/requisitos/funcionalidades/sessao-e-jogadores.md, RF-01.8): resultado de cada partida
 * e placar geral da sessão. A soma de várias sessões fica em player-stats.ts (RF-18.6).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameLabel, outcomeText, resultCredits, type ExternalResult } from './external-result';
import {
  competitorLabel,
  competitorPlayers,
  departedTablePlayers,
  joinNames,
  matchParticipantIds,
  type MatchState,
} from './match';
import { matchPlacement, ordinal } from './placement';
import {
  qseOutcomeParts,
  qsePlacementParts,
  QSE_LABEL,
  qseWinner,
  type QseResultRow,
} from './qse-result';
import { playerKey, teamKey, type ScoreKey } from './scoring';
import { owners } from './table';
import {
  joinParticipantText,
  participantTextValue,
  type ParticipantText,
} from './participant-text';
import { teamName } from './teams';
import type { PlayerId } from './teams';

export type MatchOutcome = {
  /** Número da partida na sessão, a partir de 1, na ordem em que começaram. */
  number: number;
  /** Ex.: "Ana venceu", "Empate: Time 1 e Time 2", "Não encerrada". */
  text: string;
  textParts?: ParticipantText;
  placementParts?: ParticipantText;
  finished: boolean;
  /** Colocação final da partida do app (RF-05.9), ex.: "1º Ana (12) · 2º Bruno (8)". */
  placement?: string;
};

export type Standing = { playerId: PlayerId; name: string; wins: number; draws: number };

export type SessionSummary = { matches: MatchOutcome[]; standings: Standing[] };

/** Resultado de jogo fora do app (RF-02.10), que conta como uma partida no resumo. */
export type ExternalEntry = { external: ExternalResult };

/** Quem sou eu? que chegou ao fim (QSE-05.4). */
export type QseEntry = { qse: QseResultRow[] };

/** Item do resumo: partida do app, resultado de jogo fora do app ou Quem sou eu?. */
export type SummaryEntry = MatchState | ExternalEntry | QseEntry;

/**
 * Monta o resumo a partir das partidas da sessão, na ordem em que aconteceram.
 * Vitória de time conta para cada jogador do time; empate conta como empate para
 * cada empatado. Partidas não encerradas aparecem, mas não contam.
 * Resultados de jogo fora do app (RF-02.10) entram como partidas, com o nome do jogo.
 * `names` traz os jogadores atuais; quem saiu no meio usa o nome guardado na partida.
 */
export function buildSessionSummary(
  entries: readonly SummaryEntry[],
  names: Record<PlayerId, string>,
): SessionSummary {
  const byPlayer = new Map<PlayerId, Standing>();
  const credit = (id: PlayerId, name: string, field: 'wins' | 'draws') => {
    const row = byPlayer.get(id) ?? { playerId: id, name, wins: 0, draws: 0 };
    row[field] += 1;
    byPlayer.set(id, row);
  };

  const matches = entries
    .filter((entry) => !('config' in entry) || entry.config.table?.score !== false)
    .map((entry, i): MatchOutcome => {
      const number = i + 1;
      if ('external' in entry) {
        const result = entry.external;
        for (const { member, kind } of resultCredits(result)) {
          credit(
            member.playerId,
            names[member.playerId] ?? member.name,
            kind === 'win' ? 'wins' : 'draws',
          );
        }
        return {
          number,
          text: `${gameLabel(result)}: ${outcomeText(result)}`,
          finished: true,
          textParts: [`${gameLabel(result)}: `, ...externalOutcomeParts(result)],
        };
      }
      if ('qse' in entry) {
        const rows = entry.qse.map((row) => ({ ...row, name: names[row.playerId] ?? row.name }));
        const winner = qseWinner(rows);
        if (winner) credit(winner.playerId, winner.name, 'wins');
        const textParts = [`${QSE_LABEL}: `, ...qseOutcomeParts(rows)];
        const placementParts = qsePlacementParts(rows);
        return {
          number,
          text: participantTextValue(textParts),
          textParts,
          placement: participantTextValue(placementParts),
          placementParts,
          finished: true,
        };
      }
      const state = entry;
      const allNames = { ...state.departed, ...names };
      if (state.status !== 'finished' || !state.result) {
        return { number, text: 'Não encerrada', finished: false };
      }
      const { winners, draw } = state.result;
      for (const key of winners) {
        for (const id of competitorPlayers(key, state)) {
          credit(id, allNames[id] ?? 'Jogador removido', draw ? 'draws' : 'wins');
        }
      }
      return { number, ...matchOutcome(state, names), finished: true };
    });

  const standings = [...byPlayer.values()].sort(
    (a, b) => b.wins - a.wins || b.draws - a.draws || a.name.localeCompare(b.name, 'pt-BR'),
  );
  return { matches, standings };
}

/**
 * Resultado e colocação final (RF-05.9) de uma partida do app encerrada, em texto.
 * Usado no resumo da sessão (RF-01.8) e no histórico de partidas (RF-09.1).
 * `names` traz os jogadores atuais; quem saiu no meio usa o nome guardado na partida.
 */
/** Resultado de partida encerrada sem vencedor no meio (RF-05.11). */
export const STOPPED_TEXT = 'Sem vencedor (interrompida)';

export function matchOutcome(
  state: MatchState,
  names: Record<PlayerId, string>,
): {
  text: string;
  placement: string;
  textParts: ParticipantText;
  placementParts: ParticipantText;
} {
  const allNames = { ...state.departed, ...names };
  const participant = (key: ScoreKey) => ({ key, name: competitorLabel(key, allNames) });
  const winners = state.result?.winners ?? [];
  const stopped = !!state.result?.stopped;
  const textParts: ParticipantText = stopped
    ? [STOPPED_TEXT]
    : winners.length === 0
      ? ['Sem vencedor']
      : state.result?.draw
        ? [
            'Empate: ',
            ...joinParticipantText(
              winners.map((key) => [participant(key)]),
              ', ',
              ' e ',
            ),
          ]
        : [participant(winners[0]), ' venceu'];
  const rows = matchPlacement(state).map((p): ParticipantText =>
    stopped
      ? [participant(p.key), ` ${p.total}`]
      : [`${ordinal(p.position)} `, participant(p.key), ` (${p.total})`],
  );
  const placementParts = [...(stopped ? ['Placar: '] : []), ...joinParticipantText(rows, ' · ')];
  return {
    text: participantTextValue(textParts),
    placement: participantTextValue(placementParts),
    textParts,
    placementParts,
  };
}

export function externalOutcomeParts(result: ExternalResult): ParticipantText {
  return result.winnerTeam === null
    ? [outcomeText(result)]
    : [{ key: teamKey(result.winnerTeam), name: teamName(result.winnerTeam) }, ' venceu'];
}

/** Resultado e valores dos contadores de uma mesa sem placar no histórico (RF-21.1). */
export function tableHistoryOutcome(state: MatchState, names: Record<PlayerId, string>) {
  const { table } = state;
  const config = state.config.table;
  if (config?.score !== false || !table) return null;
  const winners = state.result?.winners.map((k) => competitorLabel(k, names)) ?? [];
  const details = config.components
    .filter((c) => c.kind === 'counter')
    .map((c) => {
      // Quem foi eliminado continua no histórico com o valor em que parou.
      const keys = owners(c.scope, { ...table, eliminated: [] }, state.teams?.length ?? 0);
      const row = table.values[c.id];
      const ranked = c.id === config.highest && !state.result?.stopped;
      if (ranked) keys.sort((a, b) => row[b] - row[a]);
      const values = keys.map(
        (k) =>
          (ranked ? ordinal(keys.findIndex((x) => row[x] === row[k]) + 1) + ' ' : '') +
          (k === 'table' ? 'Mesa' : competitorLabel(k, names)) +
          ' ' +
          row[k],
      );
      // Quem saiu não disputa a vitória: entra no fim, sem posição.
      const left = c.scope === 'player' ? departedTablePlayers(state).map(playerKey) : [];
      for (const k of left)
        if (row[k] !== undefined) values.push(`${competitorLabel(k, names)} ${row[k]} (saiu)`);
      return c.name + ': ' + values.join(' · ');
    });
  const result = state.result?.stopped
    ? STOPPED_TEXT
    : winners.length > 1
      ? 'Empate: ' + joinNames(winners)
      : winners.length
        ? winners[0] + ' venceu'
        : 'Sem vencedor';
  return {
    result,
    details: [...details, table.rounds.length + ' rodada' + (table.rounds.length === 1 ? '' : 's')],
    players: matchParticipantIds(state),
  };
}
