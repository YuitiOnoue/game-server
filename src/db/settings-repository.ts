import { count, eq } from 'drizzle-orm';

import { appSettings, sessions } from './schema';
import type { AppDatabase as Database } from './types';
import type { TimerAlert } from '@/domain/timer';

/** Chave da última versão cujas novidades foram mostradas (RNF-10). */
export const WHATS_NEW_SEEN_VERSION = 'whats_new_seen_version';

/** Chave do tema escolhido: system, light ou dark (RNF-11). */
export const THEME_PREFERENCE = 'theme_preference';

/** Aviso "adicione à Tela de Início" do iPhone já dispensado (RF-15.7). */
export const INSTALL_HINT_DISMISSED = 'install_hint_dismissed';

/** Som e vibração da Campainha (RF-17.1): 'on' ou 'off', cada um na sua chave. */
export const BUZZER_ALERT_KEYS = {
  sound: 'buzzer_sound',
  vibrate: 'buzzer_vibrate',
} as const satisfies Record<keyof TimerAlert, string>;

/** Som da Campainha online no host (RF-19.7), separado do da offline. */
export const ONLINE_BUZZER_SOUND = 'online_buzzer_sound';

export function getSetting(db: Database, key: string): string | null {
  return db.select().from(appSettings).where(eq(appSettings.key, key)).get()?.value ?? null;
}

export function setSetting(db: Database, key: string, value: string): void {
  db.insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value } })
    .run();
}

/** RF-17.1: só 'off' desliga; valor ausente ou desconhecido conta como ligado. */
export function getBuzzerAlert(db: Database): TimerAlert {
  return {
    sound: getSetting(db, BUZZER_ALERT_KEYS.sound) !== 'off',
    vibrate: getSetting(db, BUZZER_ALERT_KEYS.vibrate) !== 'off',
  };
}

export function setBuzzerAlert(db: Database, option: keyof TimerAlert, on: boolean): void {
  setSetting(db, BUZZER_ALERT_KEYS[option], on ? 'on' : 'off');
}

/** RF-19.7: na Campainha online, só 'on' liga o som; a vibração é a mesma da offline. */
export function getOnlineBuzzerAlert(db: Database): TimerAlert {
  return {
    sound: getSetting(db, ONLINE_BUZZER_SOUND) === 'on',
    vibrate: getBuzzerAlert(db).vibrate,
  };
}

export function setOnlineBuzzerAlert(db: Database, option: keyof TimerAlert, on: boolean): void {
  if (option === 'sound') setSetting(db, ONLINE_BUZZER_SOUND, on ? 'on' : 'off');
  else setBuzzerAlert(db, option, on);
}

/** Já existe alguma sessão, aberta ou arquivada? Diferencia instalação nova de atualização. */
export function hasAnySession(db: Database): boolean {
  return (db.select({ total: count() }).from(sessions).get()?.total ?? 0) > 0;
}
