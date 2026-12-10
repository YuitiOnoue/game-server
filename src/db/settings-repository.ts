import { count, eq } from 'drizzle-orm';

import { appSettings, sessions } from './schema';
import type { AppDatabase as Database } from './types';

/** Chave da última versão cujas novidades foram mostradas (RNF-10). */
export const WHATS_NEW_SEEN_VERSION = 'whats_new_seen_version';

/** Chave do tema escolhido: system, light ou dark (RNF-11). */
export const THEME_PREFERENCE = 'theme_preference';

/** Aviso "adicione à Tela de Início" do iPhone já dispensado (RF-15.7). */
export const INSTALL_HINT_DISMISSED = 'install_hint_dismissed';

export function getSetting(db: Database, key: string): string | null {
  return db.select().from(appSettings).where(eq(appSettings.key, key)).get()?.value ?? null;
}

export function setSetting(db: Database, key: string, value: string): void {
  db.insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value } })
    .run();
}

/** Já existe alguma sessão, aberta ou arquivada? Diferencia instalação nova de atualização. */
export function hasAnySession(db: Database): boolean {
  return (db.select({ total: count() }).from(sessions).get()?.total ?? 0) > 0;
}
