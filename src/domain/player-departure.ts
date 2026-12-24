/**
 * Saída e volta de jogadores no meio das partidas
 * (docs/requisitos/funcionalidades/sessao-e-jogadores.md, RF-01.7).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */
import { activeMatchLabel } from './active-matches';
import type { MatchState } from './match';
import { playerKey, totals } from './scoring';
import { nameKey } from './session';

/** O que acontece ao remover alguém com partida em andamento. */
export type RemovalImpact = {
  /** De quantas partidas em andamento a pessoa sai. */
  leaves: number;
  /** Adivinhe a frase espera por todos (FRA-01.3): sem a pessoa, não anda. */
  blocksPhrase: boolean;
};

/** Mensagem da confirmação "Remover Caio?": o que se perde. */
export function removalMessage(name: string, impact: RemovalImpact, hasDevice: boolean): string {
  const parts: string[] = [];
  if (impact.leaves === 1) parts.push(`${name} sai da partida em andamento.`);
  if (impact.leaves > 1) parts.push(`${name} sai das partidas em andamento.`);
  if (impact.blocksPhrase) parts.push(`Adivinhe a frase não continua sem ${name}.`);
  if (parts.length === 0) parts.push('O jogo em andamento continua como está.');
  if (hasDevice) parts.push(`O celular de ${name} é desconectado da sala.`);
  return parts.join(' ');
}

/** Quem saiu e pode voltar, com os pontos que tinha em cada partida. */
export type DepartedPlayer = {
  id: number;
  name: string;
  matches: { label: string; points: number }[];
};

type ActiveMatch = { gameName: string | null; state: MatchState };

/**
 * Quem saiu de uma partida de placar por jogador com este nome. Se houver mais de um (a pessoa já
 * voltou como nova e saiu de novo), vale o último que tinha pontos ou, sem pontos, o último.
 */
export function findDeparted(
  active: readonly ActiveMatch[],
  name: string,
  presentIds: readonly number[],
): DepartedPlayer | null {
  const found = new Map<number, DepartedPlayer>();
  for (const { gameName, state } of active) {
    // TOP-01.5: no Meu top 5, quem chega só joga a partir da próxima partida.
    if (state.top5) continue;
    const sums = totals(state.score);
    for (const [rawId, departedName] of Object.entries(state.departed ?? {})) {
      const id = Number(rawId);
      const key = playerKey(id);
      if (presentIds.includes(id) || !state.score.frozen.includes(key)) continue;
      if (nameKey(departedName) !== nameKey(name)) continue;
      const player = found.get(id) ?? { id, name: departedName, matches: [] };
      player.matches.push({ label: activeMatchLabel(gameName), points: sums[key] });
      found.set(id, player);
    }
  }
  const latestFirst = [...found.values()].sort((a, b) => b.id - a.id);
  return latestFirst.find((p) => p.matches.some((m) => m.points !== 0)) ?? latestFirst[0] ?? null;
}

const pointsText = (points: number) => `${points} ${Math.abs(points) === 1 ? 'ponto' : 'pontos'}`;

/** "Caio saiu com 2 pontos." ou, com várias partidas, os pontos em cada uma. */
export function returnMessage({ name, matches }: DepartedPlayer): string {
  if (matches.length === 1) return `${name} saiu da partida com ${pointsText(matches[0].points)}.`;
  const list = matches.map((m) => `${m.label}: ${pointsText(m.points)}`).join('; ');
  return `${name} saiu das partidas com estes pontos: ${list}.`;
}
