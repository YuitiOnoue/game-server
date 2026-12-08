import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedView } from '@/components/themed-view';
import { SPIN_DURATION_MS, Wheel } from '@/components/wheel';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { saveRoll } from '@/db/dice-repository';
import { players as playersTable, wheelLists, wheelStates } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { getWheelState, saveWheelState, wheelListsQuery } from '@/db/wheel-repository';
import {
  availableOptions,
  LETTERS_SOURCE_LABEL,
  listSource,
  sourceListId,
  spinIndex,
  WHEEL_LETTERS,
  type WheelSource,
} from '@/domain/wheel';
import { useTheme } from '@/hooks/use-theme';

/** Roleta (RF-06.3) com os jogadores ou uma lista salva, com ou sem reposição (RF-06.4). */
export default function WheelScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);

  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const lists = useDbQuery(() => wheelListsQuery(db, sessionId).all(), [wheelLists], sessionId);
  const state = useDbQuery(() => getWheelState(db, sessionId), [wheelStates], sessionId);

  const canUsePlayers = players.length >= 2;
  const list = lists.find((l) => listSource(l.id) === state.source) ?? null;
  // Sem a lista (ou sem jogadores suficientes), usa o que houver; as letras sempre existem.
  const source: WheelSource = list
    ? listSource(list.id)
    : state.source === 'letters'
      ? 'letters'
      : canUsePlayers
        ? 'players'
        : lists[0]
          ? listSource(lists[0].id)
          : 'letters';
  const current = lists.find((l) => listSource(l.id) === source) ?? null;
  const options =
    source === 'players'
      ? players.map((p) => p.name)
      : source === 'letters'
        ? [...WHEEL_LETTERS]
        : (current?.options ?? []);
  const sourceName =
    source === 'players'
      ? 'Jogadores'
      : source === 'letters'
        ? LETTERS_SOURCE_LABEL
        : (current?.name ?? '');
  const available = state.withoutReplacement ? availableOptions(options, state.removed) : options;

  // Opções do último giro: o disco continua com elas até o próximo giro.
  const [shown, setShown] = useState<string[] | null>(null);
  const [spin, setSpin] = useState<{ key: number; index: number } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  const resetView = () => {
    setShown(null);
    setResult(null);
  };

  const choose = (next: WheelSource) => {
    resetView();
    saveWheelState(db, sessionId, { source: next, removed: [] });
  };

  const spinNow = () => {
    const index = spinIndex(available.length, Math.random);
    const picked = available[index];
    setShown(available);
    setSpin({ key: (spin?.key ?? 0) + 1, index });
    setSpinning(true);
    setResult(null);
    // O resultado vai para o histórico da sessão (RF-06.11) e, sem reposição, sai da roleta.
    saveRoll(db, sessionId, {
      groups: [{ label: `Roleta (${sourceName})`, values: [picked], summable: false }],
      total: null,
    });
    if (state.withoutReplacement)
      saveWheelState(db, sessionId, { removed: [...state.removed, picked] });
    timeout.current = setTimeout(() => {
      setSpinning(false);
      setResult(picked);
    }, SPIN_DURATION_MS + 100);
  };

  const editList = (listId?: number) =>
    router.push({
      pathname: '/sessao/[id]/roleta-lista',
      params:
        listId === undefined
          ? { id: String(sessionId) }
          : { id: String(sessionId), listId: String(listId) },
    });

  const sourceOptions = [
    ...(canUsePlayers ? [{ value: 'players' as WheelSource, label: 'Jogadores' }] : []),
    { value: 'letters' as WheelSource, label: LETTERS_SOURCE_LABEL },
    ...lists.map((l) => ({ value: listSource(l.id), label: l.name })),
  ];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Roleta',
          // Histórico de jogadas como ícone no topo (RF-06.11).
          headerRight: () => (
            <HeaderIconButton
              icon="history"
              accessibilityLabel="Histórico de jogadas"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/historico',
                  params: { id: String(sessionId) },
                })
              }
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <>
          {sourceOptions.length > 1 && (
            <SegmentedControl
              options={sourceOptions}
              value={source}
              onChange={choose}
              accessibilityLabel="Opções da roleta"
              wrap
            />
          )}
          <Wheel options={shown ?? available} spin={spin} />
          {result !== null && (
            <Notice
              tone="success"
              text={`Saiu: ${result}`}
              accessibilityLabel={`Resultado da roleta: ${result}`}
            />
          )}
          {state.withoutReplacement && (
            <Notice
              text={
                available.length === 0
                  ? 'Todas as opções já saíram. Reinicie a roleta para girar de novo.'
                  : `Restam ${available.length} de ${options.length} opções.`
              }
            />
          )}
          {state.withoutReplacement && state.removed.length > 0 && (
            <PrimaryButton
              label="Reiniciar roleta"
              icon="restart"
              variant="secondary"
              disabled={spinning}
              onPress={() => {
                resetView();
                saveWheelState(db, sessionId, { removed: [] });
              }}
            />
          )}
          <CheckboxRow
            label="Sem reposição (a opção sorteada sai da roleta)"
            checked={state.withoutReplacement}
            onChange={(withoutReplacement) => {
              resetView();
              saveWheelState(db, sessionId, { withoutReplacement, removed: [] });
            }}
          />
        </>
        <View style={styles.actions}>
          {sourceListId(source) !== null && current && (
            <PrimaryButton
              label="Editar lista"
              icon="pencil"
              variant="secondary"
              disabled={spinning}
              onPress={() => {
                resetView();
                editList(current.id);
              }}
            />
          )}
          <PrimaryButton
            label="Nova lista"
            icon="plus"
            variant="secondary"
            disabled={spinning}
            onPress={() => editList()}
          />
        </View>
      </ScrollView>

      {/* Girar fica fixo embaixo, sempre ao alcance (RF-06.3). */}
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton
          label={spinning ? 'Girando…' : 'Girar'}
          icon="rotate-right"
          disabled={spinning || available.length === 0}
          onPress={spinNow}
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
  actions: {
    gap: Spacing.two,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
