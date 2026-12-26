import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { AppInfo } from '@/domain/feedback';

/** Versão e aparelho, que vão junto com os erros (RNF-13) e o feedback (RF-20). */
export function appInfo(): AppInfo {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
  const build = Application.nativeBuildVersion;
  return {
    version: build ? `${version}+${build}` : version,
    platform: Platform.OS,
    system: Platform.OS === 'web' ? navigator.userAgent : `${Platform.OS} ${Platform.Version}`,
  };
}
