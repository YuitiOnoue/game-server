import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutRectangle } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Notice } from '@/components/notice';
import { SecretOrderNumberReview } from '@/components/ordem-secreta/distribution';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ReorderableList } from '@/components/reorderable-list';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  canSwapSecretOrder,
  secretOrderResultLabel,
  secretOrderWon,
  type SecretOrderRound,
} from '@/domain/ordem-secreta';
import { ordinal } from '@/domain/placement';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

/** ORD-03.1: o grupo conversa e coloca os nomes em ordem. */
export function SecretOrderSort({
  round,
  colors,
  hostNumber,
  onOrder,
  onConfirm,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  hostNumber?: number;
  onOrder: (order: number[]) => void;
  onConfirm: (order: number[]) => void;
}) {
  const [order, setOrder] = useState(round.order);
  return (
    <>
      <ReorderableList
        items={round.players.map(({ name }) => name)}
        colors={round.players.map(({ id }) => colors[id])}
        order={order}
        onChange={setOrder}
        onCommit={onOrder}
        scroll={{
          contentStyle: styles.content,
          header: (
            <>
              <ThemedText type="subtitle" accessibilityRole="header">
                Ordenem os nomes
              </ThemedText>
              <ThemedText type="smallBold">{round.theme}</ThemedText>
              <ThemedText>
                Digam suas dicas em voz alta e arrastem os nomes do menor número para o maior.
              </ThemedText>
              {hostNumber !== undefined && (
                <SecretOrderNumberReview key={hostNumber} number={hostNumber} />
              )}
            </>
          ),
        }}
      />
      <ScreenFooter>
        <PrimaryButton
          label="Confirmar ordem"
          icon={ACTION_ICONS.confirmar}
          onPress={() => onConfirm(order)}
        />
      </ScreenFooter>
    </>
  );
}

function NumberList({
  round,
  colors,
  onRowLayout,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  onRowLayout?: (position: number, layout: LayoutRectangle) => void;
}) {
  return round.order.map((index, position) => {
    const { id, name, number } = round.players[index];
    const value = position < round.revealed ? String(number) : 'Oculto';
    const place = ordinal(position + 1);
    return (
      <View
        key={id}
        style={styles.row}
        accessible
        onLayout={onRowLayout && (({ nativeEvent }) => onRowLayout(position, nativeEvent.layout))}
        accessibilityLabel={`${place} ${name}: ${value}`}>
        <ThemedText type="smallBold">{place}</ThemedText>
        <PlayerColorMark color={colors[id]} />
        <ThemedText style={styles.player}>{name}</ThemedText>
        <ThemedText type={value === 'Oculto' ? 'small' : 'smallBold'}>{value}</ThemedText>
      </View>
    );
  });
}

/** ORD-03.2: números já revelados e a troca de duas posições ainda ocultas. */
export function SecretOrderReveal({
  round,
  colors,
  hostNumber,
  onReveal,
  onSwap,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  hostNumber?: number;
  onReveal: (step: number) => void;
  onSwap: (first: number, second: number) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef({ height: 0, offset: 0 });
  const rows = useRef<LayoutRectangle[]>([]);

  // ORD-03.2: acompanha a última linha revelada sem exigir que o grupo role entre toques.
  const showRevealedRow = useCallback(() => {
    const row = rows.current[round.revealed - 1];
    const { height, offset } = metrics.current;
    if (!row || !height) return;
    const bottom = row.y + row.height;
    const target = row.y < offset ? row.y : Math.max(offset, bottom - height);
    if (target !== offset) {
      metrics.current.offset = target;
      scroll.current?.scrollTo({ y: target, animated: false });
    }
  }, [round.revealed]);

  useLayoutEffect(showRevealedRow, [showRevealedRow]);

  return (
    <>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          metrics.current.offset = nativeEvent.contentOffset.y;
        }}
        onLayout={({ nativeEvent }) => {
          metrics.current.height = nativeEvent.layout.height;
          showRevealedRow();
        }}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Revelem os números
        </ThemedText>
        <ThemedText type="smallBold">{round.theme}</ThemedText>
        {hostNumber !== undefined && (
          <SecretOrderNumberReview key={hostNumber} number={hostNumber} />
        )}
        <NumberList
          round={round}
          colors={colors}
          onRowLayout={(position, layout) => {
            rows.current[position] = layout;
            if (position === round.revealed - 1) showRevealedRow();
          }}
        />
      </ScrollView>
      <ScreenFooter>
        {canSwapSecretOrder(round) && (
          <PrimaryButton
            label="Trocar dois nomes"
            variant="secondary"
            size="medium"
            onPress={() => {
              setSelected([]);
              setChoosing(true);
            }}
          />
        )}
        <PrimaryButton
          label="Revelar próximo número"
          icon="eye-outline"
          onPress={() => onReveal(round.revealed)}
        />
      </ScreenFooter>
      <ConfirmDialog
        visible={choosing}
        title="Trocar dois nomes"
        message="Escolham dois nomes ainda ocultos. O grupo pode fazer uma troca na rodada."
        confirmLabel="Trocar posições"
        confirmDisabled={selected.length !== 2}
        onCancel={() => setChoosing(false)}
        onConfirm={() => {
          onSwap(selected[0], selected[1]);
          setChoosing(false);
        }}>
        {round.order.slice(round.revealed).map((index, offset) => {
          const { id, name } = round.players[index];
          const position = round.revealed + offset;
          return (
            <CheckboxRow
              key={id}
              label={`${ordinal(position + 1)} ${name}`}
              markerColor={colors[id]}
              checked={selected.includes(position)}
              onChange={(checked) =>
                setSelected((before) =>
                  checked ? [...before.slice(-1), position] : before.filter((p) => p !== position),
                )
              }
            />
          );
        })}
      </ConfirmDialog>
    </>
  );
}

export function SecretOrderResult({
  round,
  colors,
  canRepeat,
  onRepeat,
  onMenu,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  canRepeat: boolean;
  onRepeat: () => void;
  onMenu: () => void;
}) {
  const won = secretOrderWon(round);
  const last = round.players[round.order[round.order.length - 1]];
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {secretOrderResultLabel(won === true)}
        </ThemedText>
        <Notice
          tone={won ? 'success' : 'info'}
          text={won ? 'A ordem ficou toda crescente.' : 'Houve números fora da ordem crescente.'}
        />
        <ThemedText type="smallBold">
          Último número: {last.name}, {last.number}
        </ThemedText>
        <ThemedText type="smallBold">{round.theme}</ThemedText>
        <NumberList round={round} colors={colors} />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Jogar de novo"
          icon={ACTION_ICONS.repetir}
          disabled={!canRepeat}
          onPress={onRepeat}
        />
        <PrimaryButton
          label="Voltar ao menu"
          icon={ACTION_ICONS.voltarAoMenu}
          variant="secondary"
          onPress={onMenu}
        />
      </ScreenFooter>
    </>
  );
}

const styles = StyleSheet.create({
  content: { ...ScreenContent, gap: Spacing.three },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  player: { flex: 1 },
});
