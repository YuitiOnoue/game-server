/**
 * Histórico de partidas (docs/requisitos/funcionalidades/historico.md, RF-09): uma
 * linha por partida jogada na sessão, sem estatística por jogador (RF-09.2).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { ADIVINHE_A_FRASE, pearlHighlights, type PhrasePearl } from './adivinhe-a-frase';
import { gameLabel, outcomeText, type ExternalResult } from './external-result';
import type { FodinhaFinalLives } from './fodinha';
import { winnersOf, winReasonText, type ImpostorGame } from './impostor';
import { competitorPlayers, joinNames, type MatchState } from './match';
import {
  SECRET_ORDER,
  secretOrderResultLabel,
  secretOrderWon,
  type SecretOrderRound,
} from './ordem-secreta';
import { ordinal } from './placement';
import { externalOutcomeParts, matchOutcome, STOPPED_TEXT, tableHistoryOutcome } from './summary';
import { qseOutcomeParts, qsePlacementParts, QSE_LABEL, type QseResultRow } from './qse-result';
import { teamName, type PlayerId } from './teams';
import { playerKey, teamKey } from './scoring';
import {
  joinParticipantText,
  participantTextValue,
  type ParticipantText,
} from './participant-text';
import { formatSeconds } from './timer';
import { MOST_LIKELY, type MostLikelyGame } from './quem-e-mais-provavel';

/** Nome do jogo de uma partida sem nome (a opção "Partida livre" da Partida offline). */
export const FREE_MATCH_LABEL = 'Partida livre';
export const IMPOSTOR_LABEL = 'Impostor';
export const FODINHA_LABEL = 'Fodinha';

export type HistoryKind =
  | 'match'
  | 'impostor'
  | 'fodinha'
  | 'external'
  | 'phrase'
  | 'qse'
  | 'ordem-secreta'
  | 'quem-e-mais-provavel';

export type HistoryEntry = {
  /** Único na lista, ex.: "match-12". */
  key: string;
  kind: HistoryKind;
  sessionId: number;
  /** Quando a partida terminou. */
  at: Date;
  /** Nome do jogo (RF-09.1). */
  game: string;
  /** Ex.: "Ana venceu", "Inocentes venceram", "Time 2 venceu". */
  result: string;
  resultParts?: ParticipantText;
  detailParts?: ParticipantText[];
  participantIds?: PlayerId[];
  /** Colocação ou detalhes do resultado, uma linha cada. */
  details: string[];
  /** Nomes de quem jogou, na ordem da partida. */
  participants: string[];
  /** Resultado de Adivinhe a frase que abre "Pérolas da partida" (RF-09.5). */
  pearlsId?: number;
  mostLikelyId?: number;
};

type Origin = { id: number; sessionId: number; at: Date };

const nameOf = (names: Record<PlayerId, string>, id: PlayerId) => names[id] ?? 'Jogador removido';

/** Partida do app encerrada (RF-01.3), com placar e colocação (RF-05.9). */
export function matchHistoryEntry(
  origin: Origin,
  match: { state: MatchState; gameName: string | null },
  names: Record<PlayerId, string>,
): HistoryEntry {
  const { state } = match;
  const allNames = { ...state.departed, ...names };
  const table = tableHistoryOutcome(state, allNames);
  if (table) {
    return {
      key: 'match-' + origin.id,
      kind: 'match',
      sessionId: origin.sessionId,
      at: origin.at,
      game: match.gameName ?? FREE_MATCH_LABEL,
      result: table.result,
      details: table.details,
      participantIds: table.players,
      participants: table.players.map((id) => nameOf(allNames, id)),
    };
  }
  const ids = [...new Set(state.score.competitors.flatMap((k) => competitorPlayers(k, state)))];
  const { text, placement, textParts, placementParts } = matchOutcome(state, names);
  return {
    key: `match-${origin.id}`,
    kind: 'match',
    sessionId: origin.sessionId,
    at: origin.at,
    game: match.gameName ?? FREE_MATCH_LABEL,
    result: text,
    resultParts: textParts,
    detailParts: placement ? [placementParts] : [],
    participantIds: ids,
    details: placement ? [placement] : [],
    participants: ids.map((id) => nameOf(allNames, id)),
  };
}

/** Partida do Impostor encerrada (IMP-06): lado vencedor, motivo e palavra; ou interrompida. */
export function impostorHistoryEntry(
  origin: Origin,
  game: ImpostorGame,
  names: Record<PlayerId, string>,
): HistoryEntry {
  const allNames = { ...names, ...game.names };
  const label = (id: PlayerId) => nameOf(allNames, id);
  const impostorsWon = game.result?.winner === 'impostors';
  // Sem resultado = encerrada no meio pelo "Encerrar partida" (RF-05.11).
  const outcome = game.result
    ? `${impostorsWon ? 'Impostores' : 'Inocentes'} venceram: ${joinNames(winnersOf(game).map(label))}`
    : STOPPED_TEXT;
  const impostors = game.impostors.map(label);
  const participant = (id: PlayerId) => ({ key: playerKey(id), name: label(id) });
  const joined = (ids: readonly PlayerId[]) =>
    joinParticipantText(
      ids.map((id) => [participant(id)]),
      ', ',
      ' e ',
    );
  const reason =
    game.result?.reason === 'wordGuessed' && game.result.guesserId != null
      ? [participant(game.result.guesserId), ' (impostor) acertou a palavra']
      : game.result
        ? [winReasonText(game.result, label)]
        : null;
  return {
    key: `impostor-${origin.id}`,
    kind: 'impostor',
    sessionId: origin.sessionId,
    at: origin.at,
    game: IMPOSTOR_LABEL,
    result: outcome,
    resultParts: game.result
      ? [`${impostorsWon ? 'Impostores' : 'Inocentes'} venceram: `, ...joined(winnersOf(game))]
      : undefined,
    participantIds: game.participants,
    detailParts: [
      ...(reason ? [reason] : []),
      [`${impostors.length > 1 ? 'Impostores' : 'Impostor'}: `, ...joined(game.impostors)],
    ],
    details: [
      ...(game.result ? [winReasonText(game.result, label)] : []),
      `${impostors.length > 1 ? 'Impostores' : 'Impostor'}: ${joinNames(impostors)}`,
      `Palavra: ${game.word.text}`,
    ],
    participants: game.participants.map(label),
  };
}

/** Resultado de jogo fora do app (RF-02.10): time vencedor e os times. */
export function externalHistoryEntry(origin: Origin, result: ExternalResult): HistoryEntry {
  return {
    key: `external-${origin.id}`,
    kind: 'external',
    sessionId: origin.sessionId,
    at: origin.at,
    game: gameLabel(result),
    result: outcomeText(result),
    resultParts: externalOutcomeParts(result),
    participantIds: result.teams.flat().map((m) => m.playerId),
    detailParts: result.teams.flatMap((team, i) =>
      team.length === 0
        ? []
        : [
            [
              { key: teamKey(i), name: teamName(i) },
              ': ',
              ...joinParticipantText(
                team.map((m) => [{ key: playerKey(m.playerId), name: m.name }]),
                ', ',
                ' e ',
              ),
            ],
          ],
    ),
    details: result.teams.flatMap((team, i) =>
      team.length > 0 ? [`${teamName(i)}: ${joinNames(team.map((m) => m.name))}`] : [],
    ),
    participants: result.teams.flat().map((m) => m.name),
  };
}

/**
 * Fodinha encerrada (RF-09.4): quem ficou com mais vidas vence; colocação por vidas.
 * Encerrada sem vencedor (RF-05.11): só as vidas de quando parou.
 */
export function fodinhaHistoryEntry(
  origin: Origin,
  result: { lives: FodinhaFinalLives[]; rounds: number; stopped?: boolean },
): HistoryEntry {
  const { lives } = result;
  const ordered = [...lives].sort((a, b) => a.playerId - b.playerId);
  const participant = (p: FodinhaFinalLives) => ({ key: playerKey(p.playerId), name: p.name });
  const roundsText = result.rounds === 1 ? '1 rodada' : `${result.rounds} rodadas`;
  if (result.stopped) {
    return {
      key: `fodinha-${origin.id}`,
      kind: 'fodinha',
      sessionId: origin.sessionId,
      at: origin.at,
      game: FODINHA_LABEL,
      result: STOPPED_TEXT,
      participantIds: ordered.map((p) => p.playerId),
      detailParts: lives.length
        ? [
            [
              'Vidas: ',
              ...joinParticipantText(
                lives.map((p) => [participant(p), ` ${p.lives}`]),
                ' · ',
              ),
            ],
          ]
        : [],
      details: [
        ...(lives.length > 0
          ? [`Vidas: ${lives.map((p) => `${p.name} ${p.lives}`).join(' · ')}`]
          : []),
        roundsText,
      ],
      participants: ordered.map((p) => p.name),
    };
  }
  const best = lives[0]?.lives;
  const leadingPlayers = lives.filter((p) => p.lives === best);
  const leaders = leadingPlayers.map((p) => p.name);
  const placement = lives
    .map((p) => {
      const position = lives.findIndex((q) => q.lives === p.lives) + 1;
      return `${ordinal(position)} ${p.name} (${livesText(p.lives)})`;
    })
    .join(' · ');
  return {
    key: `fodinha-${origin.id}`,
    kind: 'fodinha',
    sessionId: origin.sessionId,
    at: origin.at,
    game: FODINHA_LABEL,
    result:
      leaders.length === 0
        ? 'Sem vencedor'
        : leaders.length === 1
          ? `${leaders[0]} venceu`
          : `Empate: ${joinNames(leaders)}`,
    participantIds: ordered.map((p) => p.playerId),
    resultParts:
      leaders.length === 1
        ? [participant(leadingPlayers[0]), ' venceu']
        : leaders.length > 1
          ? [
              'Empate: ',
              ...joinParticipantText(
                leadingPlayers.map((p) => [participant(p)]),
                ', ',
                ' e ',
              ),
            ]
          : undefined,
    detailParts: placement
      ? [
          joinParticipantText(
            lives.map((p) => [
              `${ordinal(lives.findIndex((q) => q.lives === p.lives) + 1)} `,
              participant(p),
              ` (${livesText(p.lives)})`,
            ]),
            ' · ',
          ),
        ]
      : [],
    details: [...(placement ? [placement] : []), roundsText],
    participants: ordered.map((p) => p.name),
  };
}

const livesText = (lives: number) => (Math.abs(lives) === 1 ? `${lives} vida` : `${lives} vidas`);

/** Adivinhe a frase encerrada (RF-09.5): quantas frases foram adivinhadas e o acerto mais rápido. */
export function phraseHistoryEntry(
  origin: Origin,
  result: { players: readonly { id: PlayerId; name: string }[]; pearls: readonly PhrasePearl[] },
): HistoryEntry {
  const { players, pearls } = result;
  const hits = pearls.filter(({ guessed }) => guessed).length;
  const { fastest } = pearlHighlights(pearls);
  const detail: ParticipantText | null = fastest && [
    'Acerto mais rápido: ',
    { key: playerKey(fastest.turnId), name: fastest.turnName },
    ` (${formatSeconds(Math.floor(fastest.elapsedMs / 1000))})`,
  ];
  return {
    key: `phrase-${origin.id}`,
    kind: 'phrase',
    sessionId: origin.sessionId,
    at: origin.at,
    game: ADIVINHE_A_FRASE,
    result:
      pearls.length === 1
        ? `${hits} de 1 frase adivinhada`
        : `${hits} de ${pearls.length} frases adivinhadas`,
    detailParts: detail ? [detail] : [],
    details: detail ? [participantTextValue(detail)] : [],
    participantIds: players.map(({ id }) => id),
    participants: players.map(({ name }) => name),
    pearlsId: origin.id,
  };
}

/** QMP-05: o histórico leva ao mesmo resumo que o host viu no fim da partida. */
export function mostLikelyHistoryEntry(origin: Origin, game: MostLikelyGame): HistoryEntry {
  const max = Math.max(...game.scores.map((score) => score.points));
  const leaders = game.players.filter((p) =>
    game.scores.some((s) => s.id === p.id && s.points === max),
  );
  return {
    key: `quem-e-mais-provavel-${origin.id}`,
    kind: 'quem-e-mais-provavel',
    sessionId: origin.sessionId,
    at: origin.at,
    game: MOST_LIKELY,
    result:
      leaders.length === 1
        ? `${leaders[0].name} venceu`
        : `Empate: ${joinNames(leaders.map((p) => p.name))}`,
    details: [
      game.results.length === 1
        ? '1 pergunta concluída'
        : `${game.results.length} perguntas concluídas`,
    ],
    participantIds: game.players.map((p) => p.id),
    participants: game.players.map((p) => p.name),
    mostLikelyId: origin.id,
  };
}

/** "Quem sou eu?" que chegou ao fim (RF-09.6): vence o 1º lugar; colocação com os personagens. */
export function qseHistoryEntry(origin: Origin, rows: readonly QseResultRow[]): HistoryEntry {
  const resultParts = qseOutcomeParts(rows);
  const placement = qsePlacementParts(rows);
  return {
    key: `qse-${origin.id}`,
    kind: 'qse',
    sessionId: origin.sessionId,
    at: origin.at,
    game: QSE_LABEL,
    result: participantTextValue(resultParts),
    resultParts,
    details: [participantTextValue(placement)],
    detailParts: [placement],
    participantIds: rows.map((row) => row.playerId),
    participants: rows.map((row) => row.name),
  };
}

/** ORD-04.1: o resultado coletivo entra no histórico. */
export function secretOrderHistoryEntry(origin: Origin, round: SecretOrderRound): HistoryEntry {
  return {
    key: `ordem-secreta-${origin.id}`,
    kind: 'ordem-secreta',
    sessionId: origin.sessionId,
    at: origin.at,
    game: SECRET_ORDER,
    result: secretOrderResultLabel(secretOrderWon(round) === true),
    details: [`Tema: ${round.theme}`],
    participantIds: round.players.map(({ id }) => id),
    participants: round.players.map(({ name }) => name),
  };
}

/** Mais recente primeiro. */
export function sortHistory(entries: readonly HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** Jogos que aparecem no histórico, em ordem alfabética, para o filtro (RF-09.3). */
export function historyGames(entries: readonly HistoryEntry[]): string[] {
  return [...new Set(entries.map((e) => e.game))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Filtra pelo jogo; null = todos. */
export function filterHistory(
  entries: readonly HistoryEntry[],
  game: string | null,
): HistoryEntry[] {
  return game === null ? [...entries] : entries.filter((e) => e.game === game);
}
