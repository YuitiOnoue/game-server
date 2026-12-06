import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { parseQrShare } from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/**
 * RF-08.9: lê pela câmera o QR code de uma categoria de outro aparelho e volta para
 * "Adicionar palavras" com o texto colado, para conferir a prévia antes de salvar.
 */
export default function DictionaryReadQrScreen() {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  // A câmera avisa várias vezes o mesmo código: usa uma vez só.
  const done = useRef(false);
  const lastInvalid = useRef<string | null>(null);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (done.current || data === lastInvalid.current) return;
    if (!parseQrShare(data)) {
      lastInvalid.current = data;
      setError('Esse QR code não é de uma categoria do dicionário.');
      return;
    }
    done.current = true;
    // Volta para "Adicionar palavras" com o texto lido.
    router.dismissTo({ pathname: '/dicionario/adicionar', params: { texto: data } });
  };

  if (!permission) return <ThemedView style={styles.container} />;

  if (!permission.granted) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <Notice
          text={
            permission.canAskAgain
              ? 'Para ler o QR code do outro aparelho, o app precisa da câmera.'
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
          Aponte a câmera para o QR code da categoria no outro aparelho.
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
    ...ScreenContent,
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
