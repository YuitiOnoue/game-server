import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { listPresets, setPresetHidden, hiddenGames, setGameHidden } from '@/db/presets-repository';
import { appSettings, presets as presetsTable } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { BUILT_IN_GAMES, presetLabel } from '@/domain/preset';
import { useTheme } from '@/hooks/use-theme';

/** Presets salvos (RF-10.3), que valem para todas as sessões. */
export default function PresetsScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const hidden = useDbQuery(() => hiddenGames(db), [appSettings]);
  const presetList = useDbQuery(() => listPresets(db), [presetsTable]);

  const open = (id: number | 'novo') =>
    router.push({ pathname: '/presets/[id]', params: { id: String(id) } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Notice text="Um preset guarda a configuração de uma partida com placar, do Impostor ou da Fodinha. Escolha-o em Partida offline; os do Impostor também aparecem em Partida online." />
        {presetList.length === 0 && <Notice text="Nenhum preset salvo." />}
        {presetList.map((preset) => (
          <ListRow
            key={preset.id}
            title={preset.name}
            // RF-10.9: o preset do Impostor se distingue na lista.
            detail={
              preset.config.impostor ? 'Impostor' : preset.config.fodinha ? 'Fodinha' : undefined
            }
            onPress={() => open(preset.id)}
          />
        ))}
        {/* RF-10.8: escolher quais jogos aparecem na Partida offline e na online. */}

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Aparecem ao começar uma partida</ThemedText>
          {BUILT_IN_GAMES.map(({ value, label }) => (
            <CheckboxRow
              key={value}
              label={label}
              checked={!hidden.has(value)}
              onChange={(show) => setGameHidden(db, value, !show)}
            />
          ))}
          {presetList.map((preset) => (
            <CheckboxRow
              key={preset.id}
              label={presetLabel(preset.name)}
              checked={!preset.hidden}
              onChange={(show) => setPresetHidden(db, preset.id, !show)}
            />
          ))}
          <ThemedText type="small" themeColor="textSecondary">
            Os desmarcados continuam salvos aqui.
          </ThemedText>
        </View>
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton icon={ACTION_ICONS.criar} label="Novo preset" onPress={() => open('novo')} />
        {/* Importar de outro aparelho (RF-10.7). */}
        <PrimaryButton
          icon={ACTION_ICONS.lerQrCode}
          label="Importar por QR code"
          variant="secondary"
          onPress={() => router.push('/presets/importar')}
        />
      </ScreenFooter>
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
});
