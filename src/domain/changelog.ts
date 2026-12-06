/**
 * Novidades da versão (RNF-10). O texto vem do CHANGELOG.md da raiz: uma seção
 * "## X.Y.Z" por versão, com uma linha "- ..." por mudança.
 */
export type ChangelogEntry = {
  version: string;
  items: string[];
};

/** Lê as seções do CHANGELOG.md, da mais nova para a mais antiga, como estão no arquivo. */
export function parseChangelog(text: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const heading = /^## (\d+\.\d+\.\d+)\s*$/.exec(line);
    if (heading) {
      entries.push({ version: heading[1], items: [] });
      continue;
    }
    const item = /^- (.+)$/.exec(line);
    if (item && entries.length > 0) entries[entries.length - 1].items.push(item[1].trim());
  }
  return entries.filter((entry) => entry.items.length > 0);
}

function parseVersion(version: string): number[] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? match.slice(1).map(Number) : null;
}

/** Negativo se a < b, zero se iguais, positivo se a > b. Versão inválida conta como 0.0.0. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a) ?? [0, 0, 0];
  const pb = parseVersion(b) ?? [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/** A versão tem linhas novas para quem viu as novidades pela última vez em `seen`? */
export function isNewSince(version: string, seen: string | null): boolean {
  return seen !== null && compareVersions(version, seen) > 0;
}

/**
 * Decide se a tela Novidades abre sozinha ao abrir o app (RNF-10): uma vez depois
 * de cada atualização que traga linhas novas.
 *
 * - `seen`: versão gravada da última vez; null se nunca foi gravada.
 * - `hasUsedApp`: já existe alguma sessão. Sem versão gravada, diferencia a primeira
 *   instalação (não abre) de quem atualizou de uma versão anterior à tela (abre).
 *
 * `open` diz se abre; `since` é a versão a partir da qual as linhas são novas
 * (null = sem destaque); `save` diz se a versão atual precisa ser gravada.
 */
export function whatsNewOnLaunch(
  entries: readonly ChangelogEntry[],
  current: string,
  seen: string | null,
  hasUsedApp: boolean,
): { open: boolean; since: string | null; save: boolean } {
  if (seen === null) {
    return { open: hasUsedApp && entries.length > 0, since: null, save: true };
  }
  if (compareVersions(current, seen) <= 0) return { open: false, since: seen, save: false };
  const hasNew = entries.some(
    (entry) => isNewSince(entry.version, seen) && compareVersions(entry.version, current) <= 0,
  );
  return { open: hasNew, since: seen, save: true };
}
