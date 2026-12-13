import * as Application from 'expo-application';
import Constants from 'expo-constants';

import { backupFileName, createBackup } from '@/db/backup';
import type { AppDatabase } from '@/db/types';
import { downloadTextFile } from '@/utils/web-files';

/** Exporta a cópia a partir do banco aberto, sem depender de outra tela (RF-15.9). */
export function downloadBackup(db: AppDatabase): string {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;
  const name = backupFileName();
  downloadTextFile(name, JSON.stringify(createBackup(db, version)));
  return name;
}
