#!/usr/bin/env node
// Confere a documentação (ver AGENTS.md, seção "Documentação"):
// 1. links relativos e âncoras dos .md apontam para algo que existe;
// 2. nenhum ID de requisito (RF, RNF, IMP…) é definido duas vezes;
// 3. todo ID citado no código, nos testes ou nos docs existe nos docs;
// 4. o registro de IDs cobre todos os arquivos e requisitos, com status válido.
// Uso: node scripts/check-docs.mjs  (ou npm run check:docs)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REQ_DIR = join(ROOT, 'docs/requisitos');
const REGISTRY = join(REQ_DIR, 'README.md');
const STATUSES = [
  'Planejado',
  'Em desenvolvimento',
  'Implementado (em validação)',
  'Concluído',
  'Descartado',
  '—',
];
// Prefixos de ID: RF, RNF e os prefixos de 3 letras dos jogos (ex.: IMP).
const ID = String.raw`\b(?:RF|RNF|[A-Z]{3})-\d{2}(?:\.\d+)*\b`;
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.expo',
  'playwright-report',
  'test-results',
]);

const errors = [];
const rel = (p) => relative(ROOT, p);
const fail = (file, msg) => errors.push(`${rel(file)}: ${msg}`);
const linkPattern = /\]\(([^)\s]+)\)/g;

function localLink(file, href) {
  if (/^[a-z]+:/i.test(href)) return null; // http:, mailto:…
  const [path, anchor] = href.split('#');
  const target = path ? resolve(dirname(file), decodeURIComponent(path)) : file;
  return { target, anchor };
}

function walk(dir, filter, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, filter, out);
    else if (filter(p)) out.push(p);
  }
  return out;
}

/** Linhas fora de blocos de código, com o número da linha e sem trechos `inline`. */
function proseLines(text) {
  const out = [];
  let fenced = false;
  text.split('\n').forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      fenced = !fenced;
      return;
    }
    if (!fenced) out.push({ n: i + 1, line: line.replace(/`[^`]*`/g, '') });
  });
  return out;
}

/** Âncoras no padrão do GitHub para os títulos de um .md. */
const anchorCache = new Map();
function anchors(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const seen = new Map();
  const set = new Set();
  for (const { line } of proseLines(readFileSync(file, 'utf8'))) {
    const m = /^#{1,6}\s+(.*)$/.exec(line);
    if (!m) continue;
    const base = m[1]
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    set.add(count ? `${base}-${count}` : base);
  }
  anchorCache.set(file, set);
  return set;
}

const mdFiles = walk(ROOT, (p) => p.endsWith('.md'));
const reqFiles = mdFiles.filter((p) => p.startsWith(REQ_DIR));

// 1. Links e âncoras.
for (const file of mdFiles) {
  for (const { n, line } of proseLines(readFileSync(file, 'utf8'))) {
    for (const [, href] of line.matchAll(linkPattern)) {
      const link = localLink(file, href);
      if (!link) continue;
      const { target, anchor } = link;
      if (!existsSync(target)) {
        fail(file, `linha ${n}: link quebrado "${href}"`);
        continue;
      }
      if (
        anchor &&
        target.endsWith('.md') &&
        !anchors(target).has(decodeURIComponent(anchor).toLowerCase())
      ) {
        fail(file, `linha ${n}: âncora inexistente "${href}"`);
      }
    }
  }
}

// 2. Definições de ID nos docs de requisitos: títulos ("## RF-03 — …"),
// itens de lista ("- RF-03.1 …") e linhas de tabela ("| RNF-01 | …").
const defined = new Map(); // id -> arquivo
const defRe = new RegExp(String.raw`^\s*(?:#{2,6}\s+|[-*]\s+|\|\s*)(${ID})(?=[\s|]|$)`);
for (const file of reqFiles) {
  if (file === REGISTRY) continue;
  for (const { n, line } of proseLines(readFileSync(file, 'utf8'))) {
    const m = defRe.exec(line);
    if (!m) continue;
    const id = m[1];
    if (defined.has(id)) fail(file, `linha ${n}: ${id} já foi definido em ${rel(defined.get(id))}`);
    else defined.set(id, file);
  }
}

// 3. IDs citados no código, nos testes e nos docs precisam existir.
// Os scripts de ferramentas e seus exemplos não são requisitos do produto.
const isSource = (p) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(p);
const sources = [
  ...['src', 'e2e', 'worker', 'scripts/web'].flatMap((folder) =>
    walk(join(ROOT, folder), isSource),
  ),
  ...mdFiles,
];
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  // Nos .md, exemplos em blocos de código (modelos) não contam.
  const lines = file.endsWith('.md')
    ? proseLines(text)
    : text.split('\n').map((line, i) => ({ n: i + 1, line }));
  for (const { n, line } of lines) {
    for (const [id] of line.matchAll(new RegExp(ID, 'g'))) {
      if (!defined.has(id))
        fail(file, `linha ${n}: cita ${id}, que não existe nos docs de requisitos`);
    }
  }
}

// 4. Registro de IDs.
const registryText = readFileSync(REGISTRY, 'utf8');
const heading = registryText.match(/^## Registro de IDs[ \t]*$/m);
const headingEnd = heading ? heading.index + heading[0].length : registryText.length;
const firstLine = registryText.slice(0, headingEnd).split('\n').length;
const covered = new Set();
const linkedFiles = new Set();
const explicitLines = new Map();
const rangeRe = new RegExp(String.raw`^(${ID}) a (${ID})$`);
const rowRe = new RegExp(String.raw`^${ID}$`);
for (const [offset, rawLine] of registryText.slice(headingEnd).split('\n').entries()) {
  const line = rawLine.replace(/^ {1,3}(?=\|)/, '');
  if (!line.startsWith('|') || /^\|\s*(ID|---)/.test(line)) continue;
  const lineNumber = firstLine + offset;
  const [idCell, , fileCell, , status] = line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());
  if (!STATUSES.includes(status)) {
    fail(REGISTRY, `linha ${lineNumber}: status "${status}" inválido em "${idCell}"`);
  }
  const files = new Set();
  for (const [, href] of (fileCell ?? '').matchAll(linkPattern)) {
    const link = localLink(REGISTRY, href);
    if (link) files.add(link.target);
  }
  const range = rangeRe.exec(idCell);
  let ids;
  if (range) {
    const [, from, to] = range;
    const start = /^(\D+-)(\d{2})$/.exec(from);
    const end = /^(\D+-)(\d{2})$/.exec(to);
    if (!start || !end || start[1] !== end[1] || Number(start[2]) > Number(end[2])) {
      fail(REGISTRY, `linha ${lineNumber}: intervalo inválido em "${idCell}"`);
      continue;
    }
    ids = Array.from(
      { length: Number(end[2]) - Number(start[2]) + 1 },
      (_, i) => start[1] + String(Number(start[2]) + i).padStart(2, '0'),
    );
  } else if (rowRe.test(idCell)) {
    const previous = explicitLines.get(idCell);
    if (previous !== undefined) {
      fail(REGISTRY, `linha ${lineNumber}: ${idCell} repete a linha ${previous}`);
    } else {
      explicitLines.set(idCell, lineNumber);
    }
    ids = [idCell];
  } else {
    fail(REGISTRY, `linha ${lineNumber}: ID inválido em "${idCell}"`);
    continue;
  }
  for (const id of ids) {
    const file = defined.get(id);
    if (!file) fail(REGISTRY, `linha ${lineNumber}: ${id} não está definido nos requisitos`);
    else if (!files.has(file))
      fail(REGISTRY, `linha ${lineNumber}: ${id} está definido em ${rel(file)}`);
    else {
      covered.add(id);
      linkedFiles.add(file);
    }
  }
}
for (const [id, file] of defined) {
  if (!id.includes('.') && !covered.has(id))
    fail(file, `${id} não está no registro de IDs (${rel(REGISTRY)})`);
}
for (const file of reqFiles) {
  const isFeature = /[/\\](funcionalidades|jogos)[/\\]/.test(file) && !file.endsWith('README.md');
  if (isFeature && !linkedFiles.has(file))
    fail(REGISTRY, `${rel(file)} não aparece no registro de IDs`);
}

if (errors.length) {
  console.error(`check:docs encontrou ${errors.length} problema(s):\n`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(`check:docs ok: ${mdFiles.length} arquivos .md e ${defined.size} IDs conferidos.`);
