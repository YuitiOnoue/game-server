import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { IconButton } from '@/components/icon-button';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, ScreenContent, Spacing } from '@/constants/theme';
import {
  adjustCounter,
  adjustCounterType,
  counterTypesQuery,
  resetAllCounters,
  resetCounterType,
  setCounter,
} from '@/db/counters-repository';
import { counterTypes, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  COUNTER_STEPS,
  entryLabel,
  MAX_COUNTER_VALUE,
  MIN_COUNTER_VALUE,
  parseCounterValue,
  type CounterStep,
  type CounterType,
} from '@/domain/counters';
import { InlinePlayerName, InlinePlayerNames } from '@/components/player-color-mark';
import { usePlayerColors, usePlayerPalette, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** Pedido de zerar que espera confirmação (RF-12.5): um tipo ou todos. */
type ResetRequest = { type: 'one'; typeId: number; name: string } | { type: 'all' } | null;

const STEP_OPTIONS = COUNTER_STEPS.map((value) => ({ value, label: String(value) }));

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
          <Notice text="Acompanhe vidas, moedas ou o que quiser por jogador ou por time do último sorteio." />
        )}
        {types.map((type) => (
          <CounterCard
            key={type.id}
            type={type}
            names={names}
            colors={colors}
            onAdjust={(entryId, delta) => adjustCounter(db, sessionId, type.id, entryId, delta)}
            onSet={(entryId, value) => setCounter(db, sessionId, type.id, entryId, value)}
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
            label="Restaurar todos"
            icon={ACTION_ICONS.zerar}
            variant="warning"
            onPress={() => setReset({ type: 'all' })}
          />
        )}
      </ScreenFooter>

      <ConfirmDialog
        visible={reset !== null}
        title={
          reset?.type === 'one' ? `Restaurar "${reset.name}"?` : 'Restaurar todos os contadores?'
        }
        message={
          reset?.type === 'one'
            ? 'Os contadores deste tipo voltam ao valor inicial.'
            : 'Cada contador volta ao seu valor inicial.'
        }
        confirmLabel="Restaurar"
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
  onSet,
  onAdjustAll,
  onReset,
  onEdit,
}: {
  type: CounterType;
  names: ReadonlyMap<number, string>;
  colors: PlayerColorMap;
  onAdjust: (entryId: string, delta: number) => void;
  onSet: (entryId: string, value: number) => void;
  onAdjustAll: (delta: number) => void;
  onReset: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const teamColor = usePlayerPalette();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 350 || fontScale > 1.15;
  const [step, setStep] = useState<CounterStep>(1);
  const [typing, setTyping] = useState<{ entryId: string; label: string; value: number } | null>(
    null,
  );
  // Todas as linhas com a largura do maior número (uns 16pt por dígito), para alinhar os botões.
  const digits = Math.max(0, ...type.entries.map((entry) => String(entry.value).length));
  const valueWidth = { minWidth: Math.max(64, digits * 16 * fontScale + 12) };
  // Em tela estreita, número grande não deixa espaço para o nome: ele vai para a linha de cima.
  const stacked = narrow && digits > 3;
  return (
    <Card style={styles.card} accessibilityLabel={`Contador ${type.name}`}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <ThemedText type="subtitle">{type.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {type.scope === 'player' ? 'Por jogador' : 'Por time'} · começa em {type.initialValue}
          </ThemedText>
        </View>
        <IconButton icon="✎" accessibilityLabel={`Editar ${type.name}`} onPress={onEdit} />
      </View>

      {/* De quanto em quanto os botões andam (RF-12.3). */}
      {type.entries.length > 0 && (
        <SegmentedControl
          label="De quanto em quanto"
          accessibilityLabel={`De quanto em quanto, ${type.name}`}
          options={STEP_OPTIONS}
          value={step}
          onChange={setStep}
          wrap={narrow}
          columns={3}
        />
      )}

      {type.entries.map((entry) => {
        const label = entryLabel(entry, names);
        return (
          <View key={entry.id} style={[styles.row, stacked && styles.stackedRow]}>
            <View style={stacked ? styles.fullLine : styles.flex}>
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
              icon={`−${step}`}
              accessibilityLabel={`Diminuir ${step} em ${type.name} de ${label}`}
              onPress={() => onAdjust(entry.id, -step)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${type.name} de ${label}: ${entry.value}. Digitar valor`}
              accessibilityLiveRegion="polite"
              onPress={() => setTyping({ entryId: entry.id, label, value: entry.value })}
              style={({ pressed }) => [
                styles.valueButton,
                valueWidth,
                { borderColor: theme.accent },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="subtitle" style={styles.value}>
                {entry.value}
              </ThemedText>
            </Pressable>
            <IconButton
              icon={`+${step}`}
              accessibilityLabel={`Aumentar ${step} em ${type.name} de ${label}`}
              onPress={() => onAdjust(entry.id, step)}
            />
          </View>
        );
      })}
      {type.entries.length === 0 && <Notice text="Nenhum contador neste tipo." />}

      {/* Ajuste geral do tipo (RF-12.4). */}
      {type.entries.length > 1 && (
        <View
          style={[
            styles.row,
            stacked && styles.stackedRow,
            styles.allRow,
            { borderColor: theme.border },
          ]}>
          <ThemedText type="smallBold" style={stacked ? styles.fullLine : styles.flex}>
            Todos
          </ThemedText>
          <IconButton
            icon={`−${step}`}
            accessibilityLabel={`Diminuir ${step} em ${type.name} de todos`}
            onPress={() => onAdjustAll(-step)}
          />
          <View style={valueWidth} />
          <IconButton
            icon={`+${step}`}
            accessibilityLabel={`Aumentar ${step} em ${type.name} de todos`}
            onPress={() => onAdjustAll(step)}
          />
        </View>
      )}
      <PrimaryButton
        label={`Restaurar ${type.name}`}
        icon={ACTION_ICONS.zerar}
        size="medium"
        variant="warning"
        onPress={onReset}
      />
      {typing && (
        <TypeValueDialog
          title={`${type.name} de ${typing.label}`}
          current={typing.value}
          onSave={(value) => {
            onSet(typing.entryId, value);
            setTyping(null);
          }}
          onCancel={() => setTyping(null)}
        />
      )}
    </Card>
  );
}

/** RF-12.11: digitar o valor novo de um contador. */
function TypeValueDialog({
  title,
  current,
  onSave,
  onCancel,
}: {
  title: string;
  current: number;
  onSave: (value: number) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(String(current));
  const value = parseCounterValue(text);
  const save = () => {
    if (value !== null) onSave(value);
  };
  return (
    <ConfirmDialog
      visible
      title={title}
      confirmLabel="Salvar"
      confirmDisabled={value === null}
      onConfirm={save}
      onCancel={onCancel}>
      <View style={styles.typing}>
        <ThemedText type="smallBold">Novo valor</ThemedText>
        <TextField
          accessibilityLabel="Novo valor"
          autoFocus
          selectTextOnFocus
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          value={text}
          invalid={value === null}
          style={styles.typingInput}
          onChangeText={(next) => setText(next.replace(/[^0-9-]/g, ''))}
          onSubmitEditing={save}
        />
        <ThemedText type="small" themeColor={value === null ? 'danger' : 'textSecondary'}>
          {value === null
            ? `Digite um número inteiro entre ${MIN_COUNTER_VALUE} e ${MAX_COUNTER_VALUE}.`
            : `Estava em ${current}`}
        </ThemedText>
      </View>
    </ConfirmDialog>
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
  stackedRow: {
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  fullLine: {
    width: '100%',
  },
  allRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.three,
  },
  valueButton: {
    minHeight: 44,
    paddingHorizontal: Spacing.one,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: Radius.field,
  },
  pressed: {
    opacity: 0.7,
  },
  typing: {
    gap: Spacing.one,
  },
  typingInput: {
    textAlign: 'center',
    fontSize: 28,
  },
  value: {
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
});
