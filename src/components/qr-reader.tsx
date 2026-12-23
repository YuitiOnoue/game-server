import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useIsFocused, useNavigation } from 'expo-router';
import { useLayoutEffect, useRef, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useQrDecoder } from './qr-decoder';

type QrReaderProps<T> = {
  prompt: string;
  invalidMessage: string;
  decode: (text: string) => T | null;
  onRead: (value: T, raw: string) => void;
  onCancel: () => void;
};

const cameraUnavailable = 'Não deu para abrir o leitor. Confira a câmera e tente de novo.';

function QrCamera({
  onScanned,
  onError,
}: {
  onScanned: (result: BarcodeScanningResult) => void;
  onError: () => void;
}) {
  const active = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  return (
    <CameraView
      style={styles.container}
      facing="back"
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={(result) => {
        if (active.current) onScanned(result);
      }}
      onMountError={() => {
        if (active.current) onError();
      }}
    />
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
  const navigation = useNavigation();
  const decoderNotice = useQrDecoder(focused);
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const lastInvalid = useRef<string | null>(null);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (done.current || !navigation.isFocused() || data === lastInvalid.current) return;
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
      {decoderNotice !== null ? (
        <ThemedView style={styles.padded}>
          <Notice text={decoderNotice} />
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
        <QrCamera onScanned={onScanned} onError={() => setError(cameraUnavailable)} />
      ) : null}
      <ScreenFooter>
        {permission?.granted && decoderNotice === null && (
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
