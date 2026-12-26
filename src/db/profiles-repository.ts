import { and, countDistinct, eq, inArray, ne, sql } from 'drizzle-orm';

import { findProfile, sortProfiles, validateProfileName, type Profile } from '../domain/profiles';
import { nameKey, normalizeName, type PlayerNameError } from '../domain/session';
import { playerProfiles, players, profiles, sessions } from './schema';
import type { AppDatabase as Database } from './types';

/** Perfis salvos com a quantidade de sessões, quem joga mais primeiro (RF-18.4). */
export function listProfiles(db: Database): Profile[] {
  return sortProfiles(
    db
      .select({
        id: profiles.id,
        name: profiles.name,
        sessionCount: countDistinct(playerProfiles.sessionId),
        lastSessionAt: sql<
          number | null
        >`max(coalesce(${sessions.lastOpenedAt}, ${sessions.createdAt}))`,
      })
      .from(profiles)
      .leftJoin(playerProfiles, eq(playerProfiles.profileId, profiles.id))
      .leftJoin(sessions, eq(sessions.id, playerProfiles.sessionId))
      .groupBy(profiles.id)
      .all(),
  );
}

/** Perfis dos jogadores que estão agora na sessão, sem quem já saiu. */
export function sessionProfileIds(db: Database, sessionId: number): number[] {
  return db
    .select({ id: playerProfiles.profileId })
    .from(playerProfiles)
    .innerJoin(players, eq(players.id, playerProfiles.playerId))
    .where(eq(playerProfiles.sessionId, sessionId))
    .all()
    .map((row) => row.id);
}

/**
 * Liga um jogador novo ao perfil de mesmo nome, criando o perfil se preciso (RF-18.2). Se esse
 * perfil já é de outro jogador presente na sessão (o perfil mudou de nome), fica sem perfil:
 * duas pessoas da mesma sessão nunca dividem um.
 */
export function linkPlayer(
  tx: Database,
  sessionId: number,
  player: { id: number; name: string },
): void {
  const existing = findProfile(tx.select().from(profiles).all(), player.name);
  if (existing && sessionProfileIds(tx, sessionId).includes(existing.id)) return;
  const profileId =
    existing?.id ??
    tx.insert(profiles).values({ name: player.name }).returning({ id: profiles.id }).get().id;
  tx.insert(playerProfiles).values({ playerId: player.id, sessionId, profileId }).run();
}

/**
 * Quem voltou à sessão com o mesmo id (RF-01.7) continua no perfil que tinha. Se o perfil foi
 * apagado ou já é de outro jogador presente, vale a regra de um jogador novo.
 */
export function relinkReturningPlayer(
  tx: Database,
  sessionId: number,
  player: { id: number; name: string },
): void {
  const mine = eq(playerProfiles.playerId, player.id);
  const link = tx.select().from(playerProfiles).where(mine).get();
  const others = tx
    .select({ id: playerProfiles.profileId })
    .from(playerProfiles)
    .innerJoin(players, eq(players.id, playerProfiles.playerId))
    .where(and(eq(playerProfiles.sessionId, sessionId), ne(players.id, player.id)))
    .all();
  if (link && !others.some((other) => other.id === link.profileId)) return;
  tx.delete(playerProfiles).where(mine).run();
  linkPlayer(tx, sessionId, player);
}

/**
 * Acompanha a troca de nome de um jogador na sessão (RF-18.2): o nome de outro perfil liga a
 * ele; num perfil criado nesta sessão e sem uso em outra, é a correção do nome e o perfil
 * acompanha; nos outros casos, é outra pessoa e ganha um perfil novo.
 */
export function relinkPlayer(
  tx: Database,
  sessionId: number,
  playerId: number,
  oldName: string,
  newName: string,
): void {
  if (nameKey(oldName) === nameKey(newName)) return;
  const all = tx.select().from(profiles).all();
  const link = tx.select().from(playerProfiles).where(eq(playerProfiles.playerId, playerId)).get();
  const current = all.find((p) => p.id === link?.profileId);
  const target = findProfile(all, newName);
  if (current && target?.id === current.id) return;

  if (current) {
    // Perfil renomeado à mão pela tela Perfis: o nome da sessão não mexe mais nele.
    const curated = nameKey(current.name) !== nameKey(oldName);
    if (curated && !target) return;
    // O perfil do nome novo já é de outra pessoa presente: cada um fica com o seu.
    if (target && sessionProfileIds(tx, sessionId).includes(target.id)) return;
    const session = tx.select().from(sessions).where(eq(sessions.id, sessionId)).get();
    const links = tx
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.profileId, current.id))
      .all();
    const onlyHere =
      !curated &&
      links.every((l) => l.sessionId === sessionId) &&
      !!session &&
      current.createdAt >= session.createdAt;
    if (onlyHere) {
      if (!target) {
        tx.update(profiles).set({ name: newName }).where(eq(profiles.id, current.id)).run();
        return;
      }
      // Leva junto quem saiu e voltou à sessão: são dois jogadores da mesma pessoa.
      tx.update(playerProfiles)
        .set({ profileId: target.id })
        .where(eq(playerProfiles.profileId, current.id))
        .run();
      tx.delete(profiles).where(eq(profiles.id, current.id)).run();
      return;
    }
    tx.delete(playerProfiles).where(eq(playerProfiles.playerId, playerId)).run();
  }
  linkPlayer(tx, sessionId, { id: playerId, name: newName });
}

/** Liga todos os jogadores: cópia de segurança anterior aos perfis (RF-15.9, RF-18.2). */
export function linkAllPlayers(tx: Database): void {
  for (const player of tx.select().from(players).all()) linkPlayer(tx, player.sessionId, player);
}

export function getProfile(db: Database, id: number): Profile | undefined {
  return listProfiles(db).find((p) => p.id === id);
}

/** Muda o nome do perfil; os nomes nas sessões ficam como estão (RF-18.5). */
export function renameProfile(db: Database, id: number, rawName: string): PlayerNameError | null {
  const others = listProfiles(db).filter((p) => p.id !== id);
  const error = validateProfileName(
    rawName,
    others.map((p) => p.name),
  );
  if (error) return error;
  db.update(profiles)
    .set({ name: normalizeName(rawName) })
    .where(eq(profiles.id, id))
    .run();
  return null;
}

/**
 * Perfis que não podem ser juntados a este (RF-18.7): os que têm jogador numa mesma sessão, até
 * quem já saiu dela, porque provavelmente são pessoas diferentes.
 */
export function profilesInSameSession(db: Database, id: number): Set<number> {
  const mine = db
    .select({ sessionId: playerProfiles.sessionId })
    .from(playerProfiles)
    .where(eq(playerProfiles.profileId, id));
  const rows = db
    .selectDistinct({ id: playerProfiles.profileId })
    .from(playerProfiles)
    .where(inArray(playerProfiles.sessionId, mine))
    .all();
  return new Set(rows.map((row) => row.id).filter((other) => other !== id));
}

/**
 * Junta dois perfis da mesma pessoa (RF-18.7): `keepId` mantém o nome e recebe os jogadores do
 * outro, que é apagado. Devolve `false`, sem mudar nada, se a junção não é permitida.
 */
export function mergeProfiles(db: Database, keepId: number, otherId: number): boolean {
  return db.transaction((tx) => {
    const find = (id: number) => tx.select().from(profiles).where(eq(profiles.id, id)).get();
    const keep = find(keepId);
    const other = find(otherId);
    if (!keep || !other || keepId === otherId) return false;
    if (profilesInSameSession(tx, keepId).has(otherId)) return false;
    tx.update(playerProfiles)
      .set({ profileId: keepId })
      .where(eq(playerProfiles.profileId, otherId))
      .run();
    // Fica a data do mais antigo: `relinkPlayer` a usa para saber se o perfil nasceu na sessão.
    if (other.createdAt < keep.createdAt) {
      tx.update(profiles).set({ createdAt: other.createdAt }).where(eq(profiles.id, keepId)).run();
    }
    tx.delete(profiles).where(eq(profiles.id, otherId)).run();
    return true;
  });
}

/** Exclui só o perfil: sessões, jogadores e partidas continuam (RF-18.5). */
export function deleteProfile(db: Database, id: number): void {
  db.delete(profiles).where(eq(profiles.id, id)).run();
}
