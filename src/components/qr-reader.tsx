import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet } from 'react-native';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type QrReaderProps<T> = {
  prompt: string;
  invalidMessage: string;
  decode: (text: string) => T | null;
  onRead: (value: T, raw: string) => void;
  onCancel: () => void;
};

const cameraUnavailable = 'Não deu para abrir o leitor. Confira a câmera e tente de novo.';
const offlineUnavailable =
  'Este navegador precisa de internet para ler o QR code. Conecte-se e volte ao leitor.';

function needsNetwork(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    !navigator.onLine &&
    typeof Reflect.get(globalThis, 'BarcodeDetector') !== 'function'
  );
}

/** Leitura de QR code para transferência de categorias e presets (RF-08.9, RF-10.7). */
export function QrReader<T>({
  prompt,
  invalidMessage,
  decode,
  onRead,
  onCancel,
}: QrReaderProps<T>) {
  const theme = useTheme();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(needsNetwork);
  const done = useRef(false);
  const lastInvalid = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const refresh = () => setOffline(needsNetwork());
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (done.current || data === lastInvalid.current) return;
    const decoded = decode(data);
    if (decoded === null) {
      lastInvalid.current = data;
      setError(invalidMessage);
      return;
    }
    done.current = true;
    onRead(decoded, data);
  };
  const cancel = () => {
    done.current = true;
    onCancel();
  };

  return (
    <ThemedView style={styles.container}>
      {offline ? (
        <ThemedView style={styles.padded}>
          <Notice text={offlineUnavailable} />
        </ThemedView>
      ) : !permission ? (
        <ThemedView style={styles.padded}>
          <Notice text="Verificando acesso à câmera…" />
        </ThemedView>
      ) : !permission.granted ? (
        <ThemedView style={styles.padded}>
          <Notice
            text={
              permission.canAskAgain
                ? 'O app precisa da câmera para ler o QR code do outro aparelho.'
                : 'A câmera está bloqueada para o app. Libere nas configurações.'
            }
          />
          {permission.canAskAgain ? (
            <PrimaryButton
              icon="camera-outline"
              label="Permitir câmera"
              onPress={requestPermission}
            />
          ) : (
            <PrimaryButton
              icon="cog-outline"
              label="Abrir configurações"
              onPress={() => Linking.openSettings()}
            />
          )}
        </ThemedView>
      ) : focused ? (
        <CameraView
          style={styles.container}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onScanned}
          onMountError={() => setError(needsNetwork() ? offlineUnavailable : cameraUnavailable)}
        />
      ) : null}
      <ScreenFooter>
        {permission?.granted && !offline && (
          <ThemedText type="small" themeColor="textSecondary">
            {prompt}
          </ThemedText>
        )}
        {error && (
          <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        <PrimaryButton
          icon={ACTION_ICONS.cancelar}
          label="Cancelar"
          variant="secondary"
          onPress={cancel}
        />
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  padded: { ...ScreenContent, gap: Spacing.three, flex: 1 },
});
