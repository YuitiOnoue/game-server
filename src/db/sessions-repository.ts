import { and, asc, count, desc, eq } from 'drizzle-orm';

import {
  MIN_PLAYERS,
  moveItem,
  normalizeName,
  playerNameErrorMessage,
  validatePlayerName,
  type PlayerNameError,
} from '../domain/session';
import { placementByPlayer, sortPlayers, type PlayerSort } from '../domain/player-order';
import type { FreeMatchRules } from '../domain/preset';
import type { Random } from '../domain/random';
import {
  departedPlayerByName,
  lastMatchWithPlacementQuery,
  onPlayerAdded,
  onPlayerRemoved,
  onPlayerReturned,
  type NewcomerOptions,
} from './matches-repository';
import { playerColorsQuery } from './player-colors-repository';
import { linkPlayer, relinkPlayer, relinkReturningPlayer } from './profiles-repository';
import type { DepartedPlayer } from '../domain/player-departure';
import { deferFodinhaGuest } from '../domain/fodinha';
import { fodinhaGames, playerColors, players, sessions } from './schema';
import { assertSessionOpen } from './open-session';
import { activeMostLikely, controlMostLikely } from './quem-e-mais-provavel-repository';
import type { AppDatabase as Database } from './types';

/**
 * Cria a sessão e seus jogadores numa única transação e a torna a sessão ativa.
 * Retorna o id da sessão.
 */
export function createSession(db: Database, name: string, playerNames: readonly string[]): number {
  return db.transaction((tx) => {
    const session = tx
      .insert(sessions)
      .values({ name, lastOpenedAt: new Date() })
      .returning({ id: sessions.id })
      .get();
    if (playerNames.length > 0) {
      const added = tx
        .insert(players)
        .values(
          playerNames.map((playerName, position) => ({
            sessionId: session.id,
            name: playerName,
            position,
          })),
        )
        .returning({ id: players.id, name: players.name })
        .all();
      for (const player of added) linkPlayer(tx, session.id, player);
    }
    return session.id;
  });
}

/** Marca a sessão como aberta agora, tornando-a a sessão ativa (RF-01.11). */
export function markSessionOpened(db: Database, sessionId: number): void {
  db.update(sessions)
    .set({ lastOpenedAt: new Date() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'open')))
    .run();
}

/** Guarda o último jogo começado, em que a Partida offline e a online abrem (RF-10.15). */
export function saveLastGame(db: Database, sessionId: number, game: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.update(sessions).set({ lastGame: game }).where(eq(sessions.id, sessionId)).run();
  });
}

/** Guarda as regras da Partida livre, em que a próxima da sessão abre (RF-10.16). */
export function saveFreeMatch(db: Database, sessionId: number, rules: FreeMatchRules): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.update(sessions).set({ freeMatch: rules }).where(eq(sessions.id, sessionId)).run();
  });
}

export function sessionByIdQuery(db: Database, id: number) {
  return db.select().from(sessions).where(eq(sessions.id, id));
}

export function sessionPlayersQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(players)
    .where(eq(players.sessionId, sessionId))
    .orderBy(asc(players.position));
}

/** Jogadores da sessão com a cor de cada um, como a sala online os conhece (RF-14.6). */
export function lobbyPlayers(db: Database, sessionId: number) {
  const slots = new Map(
    playerColorsQuery(db, sessionId)
      .all()
      .map((row) => [row.playerId, row.slot]),
  );
  return sessionPlayersQuery(db, sessionId)
    .all()
    .map(({ id, name }) => ({ id, name, cor: slots.get(id) }));
}

/** Sessões abertas com a quantidade de jogadores. A ordenação fica com o domínio. */
export function openSessionsQuery(db: Database) {
  return db
    .select({
      id: sessions.id,
      name: sessions.name,
      createdAt: sessions.createdAt,
      lastOpenedAt: sessions.lastOpenedAt,
      playerCount: count(players.id),
    })
    .from(sessions)
    .leftJoin(players, eq(players.sessionId, sessions.id))
    .where(eq(sessions.status, 'open'))
    .groupBy(sessions.id);
}

/** Quantidade de sessões abertas. */
export function openSessionCountQuery(db: Database) {
  return db.select({ total: count() }).from(sessions).where(eq(sessions.status, 'open'));
}

/** Erro de validação de jogador, com a mensagem pronta para a interface. */
export class PlayerValidationError extends Error {
  constructor(
    message: string,
    readonly code?: PlayerNameError,
  ) {
    super(message);
  }
}

/**
 * Adiciona um jogador ao fim da lista da sessão (RF-01.7). Se houver partidas em
 * andamento, ele entra em cada uma com o time e os pontos informados para ela.
 */
export function addPlayer(
  db: Database,
  sessionId: number,
  rawName: string,
  matchOptions: Record<number, NewcomerOptions> = {},
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const added = insertPlayer(tx, sessionId, rawName);
    onPlayerAdded(tx, sessionId, added.id, matchOptions);
  });
}

/** Quem saiu de uma partida em andamento com este nome e pode voltar com os pontos (RF-01.7). */
export function findDepartedPlayer(
  db: Database,
  sessionId: number,
  name: string,
): DepartedPlayer | null {
  const current = sessionPlayersQuery(db, sessionId).all();
  if (
    validatePlayerName(
      name,
      current.map((p) => p.name),
    )
  )
    return null;
  return departedPlayerByName(
    db,
    sessionId,
    name,
    current.map((p) => p.id),
  );
}

/**
 * Traz de volta, com os pontos que tinha, quem saiu de uma partida em andamento (RF-01.7). O id é
 * o mesmo de antes, então a linha do placar e a cor (RF-01.15) também são. Entra no fim da lista.
 */
export function returnPlayer(db: Database, sessionId: number, name: string): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const departed = findDepartedPlayer(tx, sessionId, name);
    if (!departed) throw new PlayerValidationError('Não há mais pontos para devolver.');
    const last = sessionPlayersQuery(tx, sessionId).all().at(-1);
    const player = { id: departed.id, name: departed.name };
    tx.insert(players)
      .values({ ...player, sessionId, position: last ? last.position + 1 : 0 })
      .run();
    relinkReturningPlayer(tx, sessionId, player);
    onPlayerReturned(tx, sessionId, player.id);
  });
}

function insertPlayer(tx: Database, sessionId: number, rawName: string) {
  const current = sessionPlayersQuery(tx, sessionId).all();
  const error = validatePlayerName(
    rawName,
    current.map((p) => p.name),
  );
  if (error) throw new PlayerValidationError(playerNameErrorMessage[error], error);
  const position = current.length === 0 ? 0 : current[current.length - 1].position + 1;
  const added = tx
    .insert(players)
    .values({ sessionId, name: normalizeName(rawName), position })
    .returning({ id: players.id, name: players.name })
    .get();
  linkPlayer(tx, sessionId, added);
  return added;
}

/** RF-14.4: o host cadastra o convidado sem incluí-lo nas partidas em andamento. */
export function addOnlineGuest(db: Database, sessionId: number, name: string) {
  return db.transaction((tx) => {
    if (sessionByIdQuery(tx, sessionId).get()?.status !== 'open') {
      throw new PlayerValidationError('Sessão encerrada.');
    }
    const added = insertPlayer(tx, sessionId, name);
    // FOD-06.3: só a Fodinha acompanha a lista da sessão ao vivo, inclusive ao desfazer.
    const where = eq(fodinhaGames.sessionId, sessionId);
    const game = tx.select().from(fodinhaGames).where(where).get();
    if (game) {
      tx.update(fodinhaGames)
        .set({
          state: deferFodinhaGuest(game.state, added.id),
          previous: game.previous ? deferFodinhaGuest(game.previous, added.id) : null,
        })
        .where(where)
        .run();
    }
    const cor = tx
      .select()
      .from(playerColors)
      .where(eq(playerColors.playerId, added.id))
      .get()?.slot;
    return { ...added, cor };
  });
}

/** Renomeia um jogador, mantendo os nomes únicos na sessão (RF-01.10). */
export function renamePlayer(
  db: Database,
  sessionId: number,
  playerId: number,
  rawName: string,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const current = sessionPlayersQuery(tx, sessionId).all();
    const index = current.findIndex((p) => p.id === playerId);
    if (index < 0) throw new PlayerValidationError('Jogador não encontrado.');
    const error = validatePlayerName(
      rawName,
      current.map((p) => p.name),
      index,
    );
    if (error) throw new PlayerValidationError(playerNameErrorMessage[error], error);
    const name = normalizeName(rawName);
    tx.update(players).set({ name }).where(eq(players.id, playerId)).run();
    relinkPlayer(tx, sessionId, playerId, current[index].name, name);
  });
}

/** Grava a ordem dos jogadores conforme a lista de ids informada. */
function writePositions(db: Database, orderedIds: readonly number[]): void {
  orderedIds.forEach((id, position) => {
    db.update(players).set({ position }).where(eq(players.id, id)).run();
  });
}

/** Move um jogador de posição (RF-01.2). */
export function movePlayer(db: Database, sessionId: number, from: number, to: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const ids = sessionPlayersQuery(tx, sessionId)
      .all()
      .map((p) => p.id);
    writePositions(tx, moveItem(ids, from, to));
  });
}

/**
 * Ordena os jogadores da sessão e grava a nova ordem (RF-01.12). "Por colocação" usa a
 * última partida encerrada da sessão (fora as encerradas sem vencedor); sem nenhuma, a ordem não muda. A partida em
 * andamento não é alterada: a nova ordem vale a partir da próxima.
 */
export function sortSessionPlayers(
  db: Database,
  sessionId: number,
  sort: PlayerSort,
  random: Random = Math.random,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const current = sessionPlayersQuery(tx, sessionId).all();
    let placement: Map<number, number> | undefined;
    if (sort === 'placement') {
      // A encerrada sem vencedor no meio não tem colocação que valha (RF-05.11).
      const last = lastMatchWithPlacementQuery(tx, sessionId).get();
      if (!last) return;
      placement = placementByPlayer(last.state);
    }
    writePositions(tx, sortPlayers(current, sort, { placement, random }));
  });
}

/**
 * Remove um jogador e reorganiza as posições (RF-01.7).
 * A sessão precisa manter pelo menos 1 jogador (RF-01.9).
 */
export function removePlayer(db: Database, sessionId: number, playerId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const current = sessionPlayersQuery(tx, sessionId).all();
    if (!current.some((p) => p.id === playerId)) return;
    if (current.length <= MIN_PLAYERS) {
      throw new PlayerValidationError(`A sessão precisa de pelo menos ${MIN_PLAYERS} jogador.`);
    }
    tx.delete(players).where(eq(players.id, playerId)).run();
    onPlayerRemoved(tx, sessionId, playerId, current.find((p) => p.id === playerId)?.name);
    writePositions(
      tx,
      current.filter((p) => p.id !== playerId).map((p) => p.id),
    );
  });
}

/** Encerra a sessão: ela fica arquivada, somente para consulta (RF-01.5). */
export function archiveSession(db: Database, sessionId: number): void {
  db.transaction((tx) => {
    const game = activeMostLikely(tx, sessionId);
    if (game) controlMostLikely(tx, sessionId, game.id, game.state.round, 'end');
    tx.update(sessions)
      .set({ status: 'archived', archivedAt: new Date() })
      .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'open')))
      .run();
  });
}

/**
 * Exclui uma sessão arquivada e tudo o que pertence a ela (RF-01.5).
 * Sessões abertas não podem ser excluídas: precisam ser encerradas antes.
 * Retorna se a sessão foi excluída.
 */
export function deleteArchivedSession(db: Database, sessionId: number): boolean {
  const result = db
    .delete(sessions)
    .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'archived')))
    .returning({ id: sessions.id })
    .all();
  return result.length > 0;
}

/** Sessões arquivadas com a quantidade de jogadores, da mais recente para a mais antiga. */
export function archivedSessionsQuery(db: Database) {
  return db
    .select({
      id: sessions.id,
      name: sessions.name,
      createdAt: sessions.createdAt,
      archivedAt: sessions.archivedAt,
      playerCount: count(players.id),
    })
    .from(sessions)
    .leftJoin(players, eq(players.sessionId, sessions.id))
    .where(eq(sessions.status, 'archived'))
    .groupBy(sessions.id)
    .orderBy(desc(sessions.archivedAt), desc(sessions.id));
}
