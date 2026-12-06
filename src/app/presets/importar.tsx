import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { importPreset } from '@/db/presets-repository';
import { decodePresetShare } from '@/domain/preset';
import { useTheme } from '@/hooks/use-theme';

/** Importar um preset lendo o QR code de outro aparelho pela câmera (RF-10.7). */
export default function ImportPresetScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  // A câmera avisa várias vezes o mesmo código: importa uma vez só.
  const done = useRef(false);
  const lastInvalid = useRef<string | null>(null);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (done.current || data === lastInvalid.current) return;
    const decoded = decodePresetShare(data);
    if (!decoded) {
      lastInvalid.current = data;
      setError('Esse QR code não é de um preset do Auxiliar de Jogos.');
      return;
    }
    done.current = true;
    const imported = importPreset(db, decoded.name, decoded.config);
    router.replace({ pathname: '/presets/[id]', params: { id: String(imported.id) } });
  };

  if (!permission) return <ThemedView style={styles.container} />;

  if (!permission.granted) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <Notice
          text={
            permission.canAskAgain
              ? 'Para importar, o app precisa da câmera para ler o QR code do outro aparelho.'
              : 'A câmera está bloqueada para o app. Libere nas configurações do celular.'
          }
        />
        {permission.canAskAgain ? (
          <PrimaryButton label="Permitir câmera" onPress={requestPermission} />
        ) : (
          <PrimaryButton label="Abrir configurações" onPress={() => Linking.openSettings()} />
        )}
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={onScanned}
      />
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Aponte a câmera para o QR code do preset no outro aparelho.
        </ThemedText>
        {error && (
          <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        <View>
          <PrimaryButton label="Cancelar" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  padded: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  camera: {
    flex: 1,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
