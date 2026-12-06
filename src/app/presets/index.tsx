import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { listPresets, setPresetHidden } from '@/db/presets-repository';
import { presets as presetsTable } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useTheme } from '@/hooks/use-theme';

/** Presets salvos (RF-10.3), que valem para todas as sessões. */
export default function PresetsScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const presetList = useDbQuery(() => listPresets(db), [presetsTable]);

  const open = (id: number | 'novo') =>
    router.push({ pathname: '/presets/[id]', params: { id: String(id) } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Notice text="Um preset guarda a configuração da partida de um jogo. Escolha-o em Nova partida, dentro da sessão." />
        {presetList.length === 0 && <Notice text="Nenhum preset salvo." />}
        {presetList.map((preset) => (
          <PrimaryButton
            key={preset.id}
            label={preset.name}
            variant="secondary"
            onPress={() => open(preset.id)}
          />
        ))}
        {/* RF-10.8: escolher quais presets aparecem em "Nova partida". */}
        {presetList.length > 0 && (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Aparecem em Nova partida</ThemedText>
            {presetList.map((preset) => (
              <CheckboxRow
                key={preset.id}
                label={preset.name}
                checked={!preset.hidden}
                onChange={(show) => setPresetHidden(db, preset.id, !show)}
              />
            ))}
            <ThemedText type="small" themeColor="textSecondary">
              Os desmarcados continuam salvos aqui.
            </ThemedText>
          </View>
        )}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton label="Novo preset" onPress={() => open('novo')} />
        {/* Importar de outro aparelho (RF-10.7). */}
        <PrimaryButton
          label="Importar por QR code"
          variant="secondary"
          onPress={() => router.push('/presets/importar')}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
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
