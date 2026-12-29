import changelogText from '../../CHANGELOG.md';

import { parseChangelog } from '@/domain/changelog';

/** Novidades de cada versão, lidas do CHANGELOG.md da raiz (RNF-10). */
export const CHANGELOG = parseChangelog(changelogText);

// RF-15.10: o export de DEV leva os fragmentos do próprio build, disponíveis também offline.
const devCommit = /^dev-([a-f0-9]{40})$/.exec(process.env.EXPO_PUBLIC_DEV_BUILD ?? '')?.[1];
export const DEV_CHANGELOG = devCommit
  ? {
      version: 'DEV',
      commit: devCommit,
      items: JSON.parse(process.env.EXPO_PUBLIC_DEV_CHANGES ?? '[]') as string[],
    }
  : null;
