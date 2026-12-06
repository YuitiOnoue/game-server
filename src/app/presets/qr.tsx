import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { getPreset } from '@/db/presets-repository';
import { encodePresetShare } from '@/domain/preset';

const MAX_QR_SIZE = 320;

/** QR code de um preset, para outro aparelho importar pela câmera (RF-10.7). */
export default function PresetQrScreen() {
  const db = useDatabase();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [preset] = useState(() => getPreset(db, Number(id)));

  if (!preset) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Preset não encontrado.</ThemedText>
      </ThemedView>
    );
  }

  const size = Math.min(MAX_QR_SIZE, Math.min(width, MaxContentWidth) - Spacing.four * 2);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" style={styles.title}>
          {preset.name}
        </ThemedText>
        <QrCode
          value={encodePresetShare(preset.name, preset.config)}
          size={size}
          accessibilityLabel={`QR code do preset ${preset.name}`}
        />
        <Notice text="No outro aparelho, abra Presets e toque em Importar por QR code. Não precisa de internet." />
        <PrimaryButton label="Voltar" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    textAlign: 'center',
  },
});
