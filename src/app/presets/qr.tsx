import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { NotFound } from '@/components/not-found';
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
    return <NotFound message="Preset não encontrado." />;
  }

  const value = encodePresetShare(preset.name, preset.config);
  const size = Math.min(MAX_QR_SIZE, Math.min(width, MaxContentWidth) - Spacing.four * 2);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" style={styles.title}>
          {preset.name}
        </ThemedText>
        {new TextEncoder().encode(value).length > 2331 ? (
          <Notice text="O preset é grande demais para um QR code. Faça uma cópia com menos componentes." />
        ) : (
          <QrCode
            value={value}
            size={size}
            accessibilityLabel={`QR code do preset ${preset.name}`}
          />
        )}
        <Notice text="No outro aparelho, abra Presets → Importar por QR code. Alguns navegadores precisam de internet para carregar o leitor." />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
