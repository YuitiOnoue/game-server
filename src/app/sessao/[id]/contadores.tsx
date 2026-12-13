import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { IconButton } from '@/components/icon-button';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  adjustCounter,
  adjustCounterType,
  counterTypesQuery,
  resetAllCounters,
  resetCounterType,
} from '@/db/counters-repository';
import { counterTypes, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { entryLabel, type CounterType } from '@/domain/counters';
import { InlinePlayerName, InlinePlayerNames } from '@/components/player-color-mark';
import { usePlayerColors, usePlayerPalette, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** Pedido de zerar que espera confirmação (RF-12.5): um tipo ou todos. */
type ResetRequest = { type: 'one'; typeId: number; name: string } | { type: 'all' } | null;

/** Contadores avulsos da sessão (RF-12). */
export default function CountersScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const [reset, setReset] = useState<ResetRequest>(null);

  const types = useDbQuery(() => counterTypesQuery(db, sessionId).all(), [counterTypes], sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const names = new Map(players.map((p) => [p.id, p.name]));

  const openEditor = (typeId?: number) =>
    router.push({
      pathname: '/sessao/[id]/contador',
      params:
        typeId === undefined
          ? { id: String(sessionId) }
          : { id: String(sessionId), typeId: String(typeId) },
    });

  const confirmReset = () => {
    if (reset?.type === 'one') resetCounterType(db, sessionId, reset.typeId);
    if (reset?.type === 'all') resetAllCounters(db, sessionId);
    setReset(null);
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Contadores' }} />
      <ScrollView contentContainerStyle={styles.content}>
        {types.length === 0 && (
          <Notice text="Crie um contador para acompanhar vidas, moedas ou o que o jogo pedir. Ele vale para cada jogador ou para cada time do último sorteio." />
        )}
        {types.map((type) => (
          <CounterCard
            key={type.id}
            type={type}
            names={names}
            colors={colors}
            onAdjust={(entryId, delta) => adjustCounter(db, sessionId, type.id, entryId, delta)}
            onAdjustAll={(delta) => adjustCounterType(db, sessionId, type.id, delta)}
            onReset={() => setReset({ type: 'one', typeId: type.id, name: type.name })}
            onEdit={() => openEditor(type.id)}
          />
        ))}
      </ScrollView>

      <ScreenFooter>
        <PrimaryButton
          label="Novo contador"
          icon={ACTION_ICONS.criar}
          onPress={() => openEditor()}
        />
        {types.length > 0 && (
          <PrimaryButton
            label="Zerar todos"
            icon={ACTION_ICONS.zerar}
            variant="warning"
            onPress={() => setReset({ type: 'all' })}
          />
        )}
      </ScreenFooter>

      <ConfirmDialog
        visible={reset !== null}
        title={reset?.type === 'one' ? `Zerar "${reset.name}"?` : 'Zerar todos os contadores?'}
        message={
          reset?.type === 'one'
            ? 'Todos os contadores deste tipo voltam ao valor inicial.'
            : 'Todos os contadores de todos os tipos voltam ao valor inicial.'
        }
        confirmLabel="Zerar"
        tone="warning"
        onConfirm={confirmReset}
        onCancel={() => setReset(null)}
      />
    </ThemedView>
  );
}

function CounterCard({
  type,
  names,
  colors,
  onAdjust,
  onAdjustAll,
  onReset,
  onEdit,
}: {
  type: CounterType;
  names: ReadonlyMap<number, string>;
  colors: PlayerColorMap;
  onAdjust: (entryId: string, delta: number) => void;
  onAdjustAll: (delta: number) => void;
  onReset: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const teamColor = usePlayerPalette();
  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}
      accessibilityLabel={`Contador ${type.name}`}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <ThemedText type="subtitle">{type.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {type.scope === 'player' ? 'Por jogador' : 'Por time'} · começa em {type.initialValue}
          </ThemedText>
        </View>
        <IconButton icon="✎" accessibilityLabel={`Editar ${type.name}`} onPress={onEdit} />
      </View>

      {type.entries.map((entry) => {
        const label = entryLabel(entry, names);
        return (
          <View key={entry.id} style={styles.row}>
            <View style={styles.flex}>
              <ThemedText type="smallBold" numberOfLines={1}>
                <InlinePlayerName
                  name={label}
                  color={
                    entry.playerId !== undefined
                      ? colors[entry.playerId]
                      : teamColor(Number(entry.id.slice(1)))
                  }
                />
              </ThemedText>
              {entry.members && entry.members.length > 0 && (
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  <InlinePlayerNames
                    names={entry.members.map((name, i) => ({
                      name,
                      color: colors[entry.memberIds?.[i] ?? -1],
                    }))}
                  />
                </ThemedText>
              )}
            </View>
            <IconButton
              icon="−"
              accessibilityLabel={`Diminuir ${type.name} de ${label}`}
              onPress={() => onAdjust(entry.id, -1)}
            />
            <ThemedText
              type="subtitle"
              style={styles.value}
              accessibilityLabel={`${type.name} de ${label}: ${entry.value}`}
              accessibilityLiveRegion="polite">
              {entry.value}
            </ThemedText>
            <IconButton
              icon="+"
              accessibilityLabel={`Aumentar ${type.name} de ${label}`}
              onPress={() => onAdjust(entry.id, 1)}
            />
          </View>
        );
      })}
      {type.entries.length === 0 && <Notice text="Nenhum contador neste tipo." />}

      {/* Ajuste geral do tipo (RF-12.4). */}
      {type.entries.length > 1 && (
        <View style={[styles.row, styles.allRow, { borderColor: theme.border }]}>
          <ThemedText type="smallBold" style={styles.flex}>
            Todos
          </ThemedText>
          <IconButton
            icon="−"
            accessibilityLabel={`Diminuir ${type.name} de todos`}
            onPress={() => onAdjustAll(-1)}
          />
          <View style={styles.value} />
          <IconButton
            icon="+"
            accessibilityLabel={`Aumentar ${type.name} de todos`}
            onPress={() => onAdjustAll(1)}
          />
        </View>
      )}
      <PrimaryButton
        label={`Zerar ${type.name}`}
        icon={ACTION_ICONS.zerar}
        size="medium"
        variant="warning"
        onPress={onReset}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.four,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  allRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.three,
  },
  value: {
    minWidth: 64,
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
});
