// Regras de versão pelo tipo do PR (README, seção "Versionamento").
import { execFileSync } from 'node:child_process';

/** Tipo do PR (Conventional Commits) -> incremento da versão. */
export const BUMP_BY_TYPE = {
  feat: 'minor',
  fix: 'patch',
  perf: 'patch',
  refactor: 'patch',
  docs: null,
  chore: null,
  test: null,
  ci: null,
};

export const TYPES = Object.keys(BUMP_BY_TYPE);

/** Lê o tipo de um título como "feat(dedos): área fixa". */
export function parseType(title) {
  const match = /^([a-z]+)(\([^)]+\))?!?: \S/.exec(title ?? '');
  return match && TYPES.includes(match[1]) ? match[1] : null;
}

export function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  return match ? match.slice(1).map(Number) : null;
}

/** Compara duas versões X.Y.Z: negativo se a < b, zero se iguais, positivo se a > b. */
export function compareVersions(a, b) {
  const [pa, pb] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/** Versão esperada a partir da versão da base e do incremento. */
export function bumpVersion(version, bump) {
  const [major, minor, patch] = parseVersion(version);
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  return version;
}

export const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

export function baseRef() {
  return process.env.BASE_REF || 'origin/main';
}

/** Título do PR: PR_TITLE (CI) ou o assunto do último commit. */
export function prTitle() {
  return process.env.PR_TITLE || git('log', '-1', '--format=%s').trim();
}

/** Versão do app.json numa ref do git. */
export function versionAt(ref) {
  return JSON.parse(git('show', `${ref}:app.json`)).expo.version;
}

/** Arquivos que mudam o app instalado (não conta docs, testes, scripts e CI; o CHANGELOG.md aparece no app). */
export function changesTheApp(base, file) {
  if (file === 'package.json') {
    const deps = (ref) => {
      const pkg = JSON.parse(
        ref ? git('show', `${ref}:package.json`) : git('show', 'HEAD:package.json'),
      );
      return JSON.stringify(pkg.dependencies ?? {});
    };
    return deps(base) !== deps(null);
  }
  if (
    /\.test\.tsx?$/.test(file) ||
    file.includes('/__tests__/') ||
    file.startsWith('src/db/testing/')
  ) {
    return false;
  }
  return (
    /^(src|assets|drizzle)\//.test(file) ||
    ['app.json', 'eas.json', 'babel.config.js', 'metro.config.js', 'CHANGELOG.md'].includes(file)
  );
}
