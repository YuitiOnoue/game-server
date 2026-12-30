import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { KeepAwake } from '@/components/keep-awake';
import { AguardandoJogador, PedidoRodape, PedirJogador } from '@/components/online/pedir-jogador';
import { SalaAviso } from '@/components/online/sala-aviso';
import { InlinePlayerName } from '@/components/player-color-mark';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SPIN_DURATION_MS, Wheel, wheelFills } from '@/components/wheel';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { saveRoll } from '@/db/dice-repository';
import { players as playersTable, wheelLists, wheelStates } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { getWheelState, saveWheelState, wheelListsQuery } from '@/db/wheel-repository';
import { lerGirar, pedidoPara, telaRoleta, type OpcaoRoleta } from '@/domain/online/ferramentas';
import { useFerramentaOnline, useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { usePlayerColorSlots, usePlayerPalette } from '@/hooks/use-player-colors';
import {
  availableOptions,
  LETTERS_SOURCE_LABEL,
  listSource,
  sourceListId,
  spinIndex,
  WHEEL_LETTERS,
  type WheelSource,
} from '@/domain/wheel';

/** Roleta (RF-06.3) com os jogadores ou uma lista salva, com ou sem reposição (RF-06.4). */
export default function WheelScreen() {
  const db = useDatabase();
  const { id, pedido } = useLocalSearchParams<{
    id: string;
    /** Jogador a quem o host pediu o giro (RF-06.17). Na rota, vale também ao recarregar. */
    pedido?: string;
  }>();
  const sessionId = Number(id);

  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const slots = usePlayerColorSlots(sessionId);
  const colorAt = usePlayerPalette();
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

  const byName = new Map(players.map((p) => [p.name, p.id]));
  const entries: OpcaoRoleta[] = available.map((name) => ({
    name,
    id: source === 'players' ? byName.get(name) : undefined,
  }));

  // Opções do último giro: o disco continua com elas até o próximo giro.
  const [shown, setShown] = useState<OpcaoRoleta[] | null>(null);
  const [spin, setSpin] = useState<{ key: number; index: number } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<OpcaoRoleta | null>(null);
  // Quem girou a pedido do host, enquanto o resultado está na tela.
  const [spunBy, setSpunBy] = useState<number | null>(null);
  const [openedAt] = useState(() => Date.now());
  // Dois toques podem chegar antes de a tela atualizar: só o primeiro gira.
  const busy = useRef(false);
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
    setSpunBy(null);
  };

  const choose = (next: WheelSource) => {
    resetView();
    saveWheelState(db, sessionId, { source: next, removed: [] });
  };

  const spinNow = (player: number | null = null) => {
    if (busy.current) return;
    busy.current = true;
    setSpunBy(player);
    if (player !== null) router.setParams({ pedido: undefined });
    const index = spinIndex(available.length, Math.random);
    const picked = entries[index];
    setShown(entries);
    setSpin({ key: (spin?.key ?? 0) + 1, index });
    setSpinning(true);
    setResult(null);
    // O resultado vai para o histórico da sessão (RF-06.11) e, sem reposição, sai da roleta.
    saveRoll(
      db,
      sessionId,
      {
        groups: [
          {
            label: `Roleta (${sourceName})`,
            values: [picked.name],
            summable: false,
            ...(picked.id !== undefined && { playerIds: [picked.id] }),
          },
        ],
        total: null,
      },
      'wheel',
    );
    if (state.withoutReplacement)
      saveWheelState(db, sessionId, { removed: [...state.removed, picked.name] });
    timeout.current = setTimeout(() => {
      busy.current = false;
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

  const display = shown ?? entries;
  const fills = wheelFills(display, slots);

  // RF-06.16: o disco gira também nos aparelhos dos convidados.
  const { sala, jogadores } = useSalaFerramenta(sessionId);
  const online = sala !== null && !sala.ocupada ? sala : null;
  // Sem a sala, ou se a pessoa saiu da sessão, o pedido não vale.
  const asked = online ? (jogadores.find((j) => String(j.id) === pedido) ?? null) : null;
  const spinner = jogadores.find((j) => j.id === spunBy) ?? null;
  const momento = `${openedAt}:${spin?.key ?? 0}`;
  useFerramentaOnline(
    sessionId,
    sala,
    jogadores,
    (jogador) => {
      const doPedido = pedidoPara(jogador, asked?.id ?? null, online?.hostId ?? null, jogadores);
      return telaRoleta(
        {
          opcoes: display,
          giro: shown && spin ? { numero: spin.key, index: spin.index, girando: spinning } : null,
          restam: state.withoutReplacement
            ? { faltam: available.length, total: options.length }
            : null,
          pedido: doPedido && { ...doPedido, momento },
          girou: spinner ? { quem: spinner.name, meu: spinner.id === jogador } : undefined,
        },
        jogadores,
      );
    },
    (jogador, dados) => {
      const toque = lerGirar(dados);
      if (!toque || toque.momento !== momento || asked?.id !== jogador) return;
      if (available.length > 0) spinNow(jogador);
    },
  );
  const pickedSlot = result?.id === undefined ? undefined : slots[result.id];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Roleta',
          // Histórico só dos giros da roleta, como ícone no topo (RF-06.11).
          headerRight: () => (
            <HeaderIconButton
              edge="right"
              icon="history"
              accessibilityLabel="Histórico da roleta"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/historico',
                  params: { id: String(sessionId), tipo: 'roleta' },
                })
              }
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Com um pedido aberto, as opções da roleta não mudam. */}
        {asked && <KeepAwake />}
        <>
          <SalaAviso sala={sala} />
          {asked && <AguardandoJogador acao="girar" nome={asked.name} />}
          {spinner && !asked && (
            <ThemedText type="subtitle" style={styles.center} accessibilityLiveRegion="polite">
              {`${spinner.name} girou`}
            </ThemedText>
          )}
          {!asked && sourceOptions.length > 1 && (
            <SegmentedControl
              options={sourceOptions}
              value={source}
              onChange={choose}
              accessibilityLabel="Opções da roleta"
              wrap
            />
          )}
          <Wheel options={display.map(({ name }) => name)} fills={fills} spin={spin} />
          {result !== null && (
            <Notice
              tone="success"
              text={
                result.id === undefined ? (
                  `Saiu: ${result.name}`
                ) : (
                  <>
                    Saiu:{' '}
                    <InlinePlayerName
                      name={result.name}
                      color={pickedSlot === undefined ? undefined : colorAt(pickedSlot)}
                    />
                  </>
                )
              }
              accessibilityLabel={`Resultado da roleta: ${result.name}`}
            />
          )}
          {state.withoutReplacement && (
            <Notice
              text={
                available.length === 0
                  ? 'Acabaram as opções! Mais uma volta? Reinicie a roleta.'
                  : `Restam ${available.length} de ${options.length} opções.`
              }
            />
          )}
          {!asked && state.withoutReplacement && state.removed.length > 0 && (
            <PrimaryButton
              label="Reiniciar roleta"
              icon="restart"
              variant="warning"
              disabled={spinning}
              onPress={() => {
                resetView();
                saveWheelState(db, sessionId, { removed: [] });
              }}
            />
          )}
          {!asked && (
            <CheckboxRow
              label="Retirar da roleta a opção sorteada"
              checked={state.withoutReplacement}
              onChange={(withoutReplacement) => {
                resetView();
                saveWheelState(db, sessionId, { withoutReplacement, removed: [] });
              }}
            />
          )}
        </>
        {!asked && (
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
              icon={ACTION_ICONS.criar}
              variant="secondary"
              disabled={spinning}
              onPress={() => editList()}
            />
          </View>
        )}
      </ScrollView>

      {/* Girar fica fixo embaixo, sempre ao alcance (RF-06.3). */}
      {asked && online ? (
        <PedidoRodape
          acao="girar"
          nome={asked.name}
          conectado={online.conectados.includes(asked.id)}
          disabled={available.length === 0}
          cancelar={() => router.setParams({ pedido: undefined })}
          jogar={() => spinNow(asked.id)}
        />
      ) : (
        <ScreenFooter>
          <PedirJogador
            acao="girar"
            detalhe={`Roleta com ${available.length} ${available.length === 1 ? 'opção' : 'opções'}`}
            sala={sala}
            jogadores={jogadores}
            disabled={spinning || available.length === 0}
            pedir={(jogador) => {
              resetView();
              router.setParams({ pedido: String(jogador) });
            }}
          />
          <PrimaryButton
            label={spinning ? 'Girando…' : 'Girar'}
            icon="rotate-right"
            disabled={spinning || available.length === 0}
            onPress={() => spinNow()}
          />
        </ScreenFooter>
      )}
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
  center: {
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.two,
  },
});
