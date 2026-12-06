import changelogText from '../../CHANGELOG.md';

import { parseChangelog } from '@/domain/changelog';

/** Novidades de cada versão, lidas do CHANGELOG.md da raiz (RNF-10). */
export const CHANGELOG = parseChangelog(changelogText);
