/**
 * Sorteio de personagens (RF-16): listas coladas no formato `Nome; personagem1, personagem2`
 * (com nível opcional no meio, `Nome; 7; personagem1, ...`), sorteio sem repetir e a
 * força do modo ranqueado por níveis (RF-02.3.5). Genérico: agentes, campeões, heróis…
 */
import { shuffle, type Random } from './random';
import { nameKey, normalizeName } from './session';
import { teamName } from './teams';

export type CharacterEntry = {
  /** Nome do jogador, ligado ao jogador da sessão pelo `nameKey`. */
  name: string;
  /** Nível de 1 a 10 para o ranqueado por níveis (RF-02.3.5), ou `null`. */
  level: number | null;
  /** Personagens liberados para o jogador, sem repetir. */
  characters: string[];
};

export const MAX_LIST_NAME_LENGTH = 30;
export const MAX_CHARACTER_NAME_LENGTH = 30;
export const MAX_CHARACTERS_PER_PLAYER = 200;
export const MAX_LIST_PLAYERS = 50;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 10;

export type LineError =
  | 'format'
  | 'emptyName'
  | 'nameTooLong'
  | 'level'
  | 'noCharacters'
  | 'characterTooLong'
  | 'tooManyCharacters'
  | 'duplicatePlayer';

export const lineErrorMessage: Record<LineError, string> = {
  format: 'use "Nome; personagem1, personagem2"',
  emptyName: 'falta o nome do jogador',
  nameTooLong: 'nome do jogador muito longo',
  level: `o nível vai de ${MIN_LEVEL} a ${MAX_LEVEL}`,
  noCharacters: 'nenhum personagem',
  characterTooLong: `personagem com mais de ${MAX_CHARACTER_NAME_LENGTH} letras`,
  tooManyCharacters: `mais de ${MAX_CHARACTERS_PER_PLAYER} personagens`,
  duplicatePlayer: 'jogador repetido',
};

export type ParseResult = {
  entries: CharacterEntry[];
  errors: { line: number; error: LineError }[];
};

/** Lê uma linha. `null` = linha vazia (ignorada). */
function parseLine(raw: string): CharacterEntry | LineError | null {
  const line = raw.trim();
  if (line === '') return null;
  const parts = line.split(';').map((part) => part.trim());
  if (parts.length < 2 || parts.length > 3) return 'format';
  const name = normalizeName(parts[0]);
  if (name === '') return 'emptyName';
  if (name.length > MAX_LIST_NAME_LENGTH) return 'nameTooLong';
  let level: number | null = null;
  if (parts.length === 3 && parts[1] !== '') {
    const value = Number(parts[1]);
    if (!Number.isInteger(value) || value < MIN_LEVEL || value > MAX_LEVEL) return 'level';
    level = value;
  }
  const seen = new Set<string>();
  const characters: string[] = [];
  for (const piece of parts[parts.length - 1].split(',')) {
    const character = normalizeName(piece);
    if (character === '') continue;
    if (character.length > MAX_CHARACTER_NAME_LENGTH) return 'characterTooLong';
    const key = nameKey(character);
    if (seen.has(key)) continue;
    seen.add(key);
    characters.push(character);
  }
  if (characters.length === 0) return 'noCharacters';
  if (characters.length > MAX_CHARACTERS_PER_PLAYER) return 'tooManyCharacters';
  return { name, level, characters };
}

/**
 * Lê o texto da lista (RF-16.2): uma linha por jogador. Linhas vazias são ignoradas;
 * personagens repetidos na mesma linha contam uma vez.
 */
export function parseCharacterText(text: string): ParseResult {
  const entries: CharacterEntry[] = [];
  const errors: ParseResult['errors'] = [];
  const names = new Set<string>();
  text.split(/\r?\n/).forEach((raw, index) => {
    const result = parseLine(raw);
    if (result === null) return;
    if (typeof result === 'string') return errors.push({ line: index + 1, error: result });
    const key = nameKey(result.name);
    if (names.has(key)) return errors.push({ line: index + 1, error: 'duplicatePlayer' });
    names.add(key);
    entries.push(result);
  });
  return { entries, errors };
}

/** Uma linha no formato do RF-16.2. */
export function formatCharacterLine(entry: CharacterEntry): string {
  const level = entry.level == null ? '' : `${entry.level}; `;
  return `${entry.name}; ${level}${entry.characters.join(', ')}`;
}

/** Texto da lista inteira, para editar e compartilhar (RF-16.2, RF-16.7). */
export function formatCharacterText(entries: readonly CharacterEntry[]): string {
  return entries.map(formatCharacterLine).join('\n');
}

export type CharacterListError = 'emptyName' | 'duplicateName' | 'empty' | 'lines' | 'tooMany';

export const characterListErrorMessage: Record<CharacterListError, string> = {
  emptyName: 'Dê um nome para a lista (ex.: o nome do jogo).',
  duplicateName: 'Já existe uma lista com esse nome.',
  empty: 'Escreva pelo menos um jogador.',
  lines: 'Corrija as linhas com erro.',
  tooMany: `Use no máximo ${MAX_LIST_PLAYERS} jogadores.`,
};

/** Valida a lista antes de salvar (RF-16.1, RF-16.2). */
export function validateCharacterList(
  name: string,
  parsed: ParseResult,
  otherNames: readonly string[],
): CharacterListError | null {
  const clean = normalizeName(name);
  if (clean === '') return 'emptyName';
  if (otherNames.some((other) => nameKey(other) === nameKey(clean))) return 'duplicateName';
  if (parsed.errors.length > 0) return 'lines';
  if (parsed.entries.length === 0) return 'empty';
  if (parsed.entries.length > MAX_LIST_PLAYERS) return 'tooMany';
  return null;
}

/** Linha da lista do jogador, comparando nomes sem maiúsculas e acentos (RF-16.3). */
export function findEntry(
  entries: readonly CharacterEntry[],
  playerName: string,
): CharacterEntry | undefined {
  const key = nameKey(playerName);
  return entries.find((entry) => nameKey(entry.name) === key);
}

/** Acrescenta uma linha `Nome; ` para cada jogador que falta na lista (RF-16.4). */
export function appendMissingPlayers(text: string, missing: readonly string[]): string {
  const { entries } = parseCharacterText(text);
  const lines = missing.filter((name) => !findEntry(entries, name)).map((name) => `${name}; `);
  if (lines.length === 0) return text;
  const base = text.replace(/\s+$/, '');
  return [base, ...lines].filter((part) => part !== '').join('\n');
}

/** Regra de repetição do sorteio (RF-16.5). */
/** Personagem sorteado para um jogador; guarda o nome para quem sair da sessão. */
export type CharacterResult = {
  playerId: number;
  name: string;
  character: string;
  /** Time do último sorteio de times, quando a regra é "Não repete no time". */
  teamIndex: number | null;
  repeated: boolean;
};

/** Resultado agrupado por time, quando foi sorteado por time. As linhas já vêm nessa ordem. */
export function groupCharacterResults(
  results: readonly CharacterResult[],
): { title: string | null; rows: CharacterResult[] }[] {
  const byTeam = results.some((r) => r.teamIndex != null);
  const groups: { title: string | null; rows: CharacterResult[] }[] = [];
  for (const row of results) {
    const title = row.teamIndex == null ? (byTeam ? 'Sem time' : null) : teamName(row.teamIndex);
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.rows.push(row);
    else groups.push({ title, rows: [row] });
  }
  return groups;
}

export type RepeatRule = 'team' | 'all' | 'none';

export type CharacterPlayer = { playerId: number; characters: readonly string[] };

export type CharacterAssignment = {
  playerId: number;
  character: string;
  /** Não houve como evitar a repetição para este jogador. */
  repeated: boolean;
};

/**
 * Sorteia um personagem por jogador, sem repetir dentro de cada grupo quando for
 * possível (RF-16.5). Usa emparelhamento com caminhos aumentantes sobre listas
 * embaralhadas: se existe um sorteio sem repetição, ele é encontrado. Quem sobra
 * recebe um personagem qualquer dos seus e fica marcado como repetido.
 */
export function drawCharacterGroup(
  players: readonly CharacterPlayer[],
  random: Random = Math.random,
): CharacterAssignment[] {
  const order = shuffle(players, random);
  const options = order.map((p) => shuffle(p.characters, random));
  // personagem (chave) → índice do jogador em `order`
  const owner = new Map<string, number>();
  const chosen: (string | null)[] = order.map(() => null);

  const tryAssign = (index: number, visited: Set<string>): boolean => {
    for (const character of options[index]) {
      const key = nameKey(character);
      if (visited.has(key)) continue;
      visited.add(key);
      const current = owner.get(key);
      if (current === undefined || tryAssign(current, visited)) {
        owner.set(key, index);
        chosen[index] = character;
        return true;
      }
    }
    return false;
  };

  order.forEach((_, index) => tryAssign(index, new Set()));

  const byId = new Map<number, CharacterAssignment>();
  order.forEach((player, index) => {
    const character = chosen[index];
    byId.set(
      player.playerId,
      character !== null
        ? { playerId: player.playerId, character, repeated: false }
        : {
            playerId: player.playerId,
            character: options[index][Math.floor(random() * options[index].length)] ?? '',
            repeated: true,
          },
    );
  });
  return players.map((p) => byId.get(p.playerId)!);
}

/**
 * Sorteia para todos os grupos. Com a regra `team`, cada time é um grupo; `all` junta
 * todos num grupo só; `none` deixa cada jogador sozinho (pode repetir).
 */
export function drawCharacters(
  groups: readonly (readonly CharacterPlayer[])[],
  rule: RepeatRule,
  random: Random = Math.random,
): CharacterAssignment[] {
  const effective =
    rule === 'all' ? [groups.flat()] : rule === 'none' ? groups.flat().map((p) => [p]) : groups;
  return effective.flatMap((group) => drawCharacterGroup(group, random));
}

/**
 * Força de 0 a 100 pelo nível da lista (RF-02.3.5): nível × 10. Quem não tem nível
 * recebe a média do grupo; sem nenhum nível, todos ficam com 50.
 */
export function levelStrengths(
  players: readonly { id: number; name: string }[],
  entries: readonly CharacterEntry[],
): Record<number, number> {
  const strengths: Record<number, number> = {};
  const known: number[] = [];
  for (const player of players) {
    const level = findEntry(entries, player.name)?.level;
    if (level != null) {
      strengths[player.id] = level * 10;
      known.push(level * 10);
    }
  }
  const average = known.length === 0 ? 50 : known.reduce((a, b) => a + b, 0) / known.length;
  for (const player of players) if (!(player.id in strengths)) strengths[player.id] = average;
  return strengths;
}

/** A lista tem pelo menos um nível, então serve para o ranqueado por níveis. */
export function hasLevels(entries: readonly CharacterEntry[]): boolean {
  return entries.some((entry) => entry.level != null);
}
