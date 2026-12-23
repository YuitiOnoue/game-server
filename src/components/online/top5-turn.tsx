import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { InlinePlayerName, PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import {
  checkTop5Items,
  MAX_TOP5_ITEM_LENGTH,
  TOP5_SIZE,
  type Top5Action,
} from '@/domain/meu-top-5';
import type { Top5Person, Top5View } from '@/domain/online/meu-top-5';
import { ordinal } from '@/domain/placement';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

const pointsText = (points: number) => `${points} ${points === 1 ? 'ponto' : 'pontos'}`;

type Props = {
  view: Top5View;
  send: (action: Top5Action) => void;
  /** Só no host: fim do tempo pelo relógio dele, no lugar do que falta. */
  endsAt?: number | null;
};

/** TOP-02 a TOP-05: a tela de um jogador, igual no aparelho dele e no do host. */
export function Top5Turn({ view, send, endsAt }: Props) {
  const { phase, onTurn } = view;
  const colorOf = useColorOf();
  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">
        {onTurn ? `Vez ${view.turn + 1} de ${view.turns} · ` : ''}Tema: {view.theme}
      </ThemedText>
      {onTurn && (
        <ThemedText type="title" accessibilityRole="header">
          {view.mine ? (
            'Sua vez'
          ) : (
            <>
              Vez de <InlinePlayerName name={onTurn.nome} color={colorOf(onTurn)} />
            </>
          )}
        </ThemedText>
      )}
      {/* A fase troca a chave: rascunho e ordem de uma vez não passam para a próxima. */}
      <Phase
        key={`${view.matchId}:${view.turn}:${phase.kind}`}
        view={view}
        send={send}
        endsAt={endsAt}
      />
    </View>
  );
}

function useColorOf() {
  const colorAt = usePlayerPalette();
  return ({ cor }: Top5Person) => (cor === undefined ? undefined : colorAt(cor));
}

function Phase({ view, send, endsAt }: Props) {
  const { phase } = view;
  switch (phase.kind) {
    case 'write':
      return <Write send={send} />;
    case 'wrote':
      return <ThemedText>Itens enviados. Aguarde o grupo terminar de escrever.</ThemedText>;
    case 'rank':
      return (
        <OrderPicker
          title="Seu top 5"
          text="Outro jogador escreveu estes itens. Toque neles na sua ordem, do 1º ao 5º. Os outros vão tentar adivinhar."
          items={phase.items}
          submitLabel="Enviar ordem"
          onSubmit={(order) => send({ kind: 'rank', order })}
        />
      );
    case 'guess':
      return (
        <OrderPicker
          title={`Qual é o top 5 de ${view.onTurn?.nome ?? ''}?`}
          text="Toque nos itens na ordem que você acha que é, do 1º ao 5º. Ninguém vê o seu palpite."
          items={phase.items}
          submitLabel="Enviar palpite"
          onSubmit={(order) => send({ kind: 'guess', order })}>
          <Remaining remainingMs={phase.remainingMs} endsAt={endsAt} />
        </OrderPicker>
      );
    case 'sent':
      return (
        <>
          <ThemedText>
            {view.mine
              ? 'Ordem enviada. Não dê dicas: o grupo está adivinhando.'
              : 'Palpite enviado. Aguarde os outros.'}
          </ThemedText>
          <Remaining remainingMs={phase.remainingMs} endsAt={endsAt} />
        </>
      );
    case 'reveal':
      return <Reveal phase={phase} />;
    case 'skipped':
      return <Notice text="Quem tinha a vez saiu da sessão. A vez foi pulada." />;
    case 'end':
      return (
        <>
          <ThemedText type="title" accessibilityRole="header">
            Fim de jogo
          </ThemedText>
          <PointsList
            title="Colocação final"
            rows={phase.placement.map((p) => ({ ...p, label: `${ordinal(p.position)} ${p.nome}` }))}
          />
        </>
      );
  }
}

/** TOP-02.1: cinco itens, cada um no seu campo. */
function Write({ send }: { send: (action: Top5Action) => void }) {
  const [draft, setDraft] = useState<string[]>(() => Array(TOP5_SIZE).fill(''));
  const checked = checkTop5Items(draft);
  return (
    <>
      <ThemedText>Escreva 5 itens sobre o tema. Outro jogador vai pôr em ordem.</ThemedText>
      {draft.map((item, i) => (
        <TextField
          key={i}
          accessibilityLabel={`Item ${i + 1}`}
          placeholder={`Item ${i + 1}`}
          value={item}
          onChangeText={(text) => setDraft(draft.map((old, j) => (j === i ? text : old)))}
          maxLength={MAX_TOP5_ITEM_LENGTH}
        />
      ))}
      {!checked.ok && checked.error === 'duplicate' && (
        <ThemedText type="small" themeColor="danger" accessibilityRole="alert">
          Há itens repetidos. Escreva cinco diferentes.
        </ThemedText>
      )}
      <PrimaryButton
        label="Enviar itens"
        icon={ACTION_ICONS.confirmar}
        disabled={!checked.ok}
        onPress={() => checked.ok && send({ kind: 'write', items: checked.items })}
      />
    </>
  );
}

/** TOP-03.1: tocar põe o item na próxima posição; tocar de novo tira. */
function OrderPicker({
  title,
  text,
  items,
  submitLabel,
  onSubmit,
  children,
}: {
  title: string;
  text: string;
  items: string[];
  submitLabel: string;
  onSubmit: (order: number[]) => void;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const [order, setOrder] = useState<number[]>([]);
  return (
    <>
      <ThemedText type="subtitle">{title}</ThemedText>
      {children}
      <ThemedText themeColor="textSecondary">{text}</ThemedText>
      {items.map((item, i) => {
        const place = order.indexOf(i);
        const picked = place >= 0;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`${item}, ${picked ? `${ordinal(place + 1)} lugar` : 'sem posição'}`}
            onPress={() => setOrder(picked ? order.filter((x) => x !== i) : [...order, i])}
            style={({ pressed }) => [
              styles.item,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: picked ? theme.accent : theme.border,
              },
              pressed && styles.pressed,
            ]}>
            <View
              style={[
                styles.place,
                { backgroundColor: picked ? theme.accent : theme.backgroundSelected },
              ]}>
              <ThemedText
                type="smallBold"
                style={{ color: picked ? theme.onAccent : theme.textSecondary }}>
                {picked ? ordinal(place + 1) : '–'}
              </ThemedText>
            </View>
            <ThemedText style={styles.flex}>{item}</ThemedText>
          </Pressable>
        );
      })}
      <PrimaryButton
        label={submitLabel}
        icon={ACTION_ICONS.confirmar}
        disabled={order.length < items.length}
        onPress={() => onSubmit(order)}
      />
    </>
  );
}

/** TOP-03.3: o tempo só corre depois que quem tem a vez envia a ordem. */
function Remaining({
  remainingMs,
  endsAt,
}: {
  remainingMs: number | null;
  endsAt?: number | null;
}) {
  if (remainingMs === null) {
    return <Notice text="O tempo começa quando a ordem for enviada." />;
  }
  return <Top5Clock key={endsAt ?? remainingMs} remainingMs={remainingMs} endsAt={endsAt} />;
}

export function Top5Clock({
  remainingMs = 0,
  endsAt,
}: {
  remainingMs?: number;
  endsAt?: number | null;
}) {
  const [end] = useState(() => endsAt ?? Date.now() + remainingMs);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  useTicker(true, () => setLeft(Math.max(0, end - Date.now())));
  return <TimerReadout text={formatRemaining(left)} label="Tempo restante" expired={left === 0} />;
}

/** TOP-03.4 e TOP-04: a ordem, o que este jogador acertou e os pontos da vez. */
function Reveal({ phase }: { phase: Extract<Top5View['phase'], { kind: 'reveal' }> }) {
  const theme = useTheme();
  const colorOf = useColorOf();
  const { ranking, guess, hits, author, points } = phase;
  return (
    <>
      {hits !== null && (
        <Notice
          tone={hits > 0 ? 'success' : 'info'}
          text={
            guess
              ? `Você acertou ${hits} de ${TOP5_SIZE}`
              : 'O tempo acabou antes de você enviar o palpite.'
          }
        />
      )}
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {ranking.map((item, place) => {
          const right = guess?.[place] === item;
          return (
            <View
              key={place}
              accessible
              accessibilityLabel={`${ordinal(place + 1)} ${item}${
                guess ? (right ? ', você acertou' : `, seu palpite: ${guess[place]}`) : ''
              }`}
              style={styles.row}>
              <ThemedText type="subtitle">{ordinal(place + 1)}</ThemedText>
              <View style={styles.flex}>
                <ThemedText type="smallBold">{item}</ThemedText>
                {guess && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {right ? '✓ Você acertou' : `Seu palpite: ${guess[place]}`}
                  </ThemedText>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Itens escritos por <InlinePlayerName name={author.nome} color={colorOf(author)} />
      </ThemedText>
      <PointsList title="Pontos da vez" rows={points.map((p) => ({ ...p, label: p.nome }))} />
    </>
  );
}

function PointsList({
  title,
  rows,
}: {
  title: string;
  rows: (Top5Person & { label: string; points: number })[];
}) {
  const theme = useTheme();
  const colorOf = useColorOf();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <FieldLabel>{title}</FieldLabel>
      {rows.map((row, i) => (
        <View
          key={i}
          accessible
          accessibilityLabel={`${row.label}: ${pointsText(row.points)}`}
          style={styles.row}>
          <PlayerColorMark color={colorOf(row)} />
          <ThemedText style={styles.flex}>{row.label}</ThemedText>
          <ThemedText type="subtitle">{row.points}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  item: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: 2,
  },
  place: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  flex: {
    flex: 1,
  },
});
