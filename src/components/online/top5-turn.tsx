import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { Top5SortableList } from '@/components/online/top5-sortable-list';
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

const WAITING_ORDER = 'O tempo acabou. O resultado aparece quando a ordem for enviada.';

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
            `Sua vez, ${view.nome}!`
          ) : (
            <>
              {phase.kind === 'guess' ? 'O top 5 de ' : 'Vez de '}
              <InlinePlayerName name={onTurn.nome} color={colorOf(onTurn)} />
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
      return <Write recipient={phase.recipient} send={send} />;
    case 'wrote':
      return <ThemedText>Itens enviados. Aguarde o grupo terminar de escrever.</ThemedText>;
    case 'rank':
      return (
        <OrderPicker
          text="Outro jogador escreveu estes itens. Arraste pelas alças até ficarem na sua ordem. Os outros vão tentar adivinhar."
          items={phase.items}
          submitLabel="Enviar ordem"
          onSubmit={(order) => send({ kind: 'rank', order })}>
          <Remaining
            remainingMs={phase.remainingMs}
            endsAt={endsAt}
            expiredText="O tempo acabou. Envie a sua ordem para o grupo ver o resultado."
          />
        </OrderPicker>
      );
    case 'guess':
      return (
        <OrderPicker
          text="Arraste os itens pelas alças até a ordem que você acha que é. Ninguém vê o seu palpite."
          items={phase.items}
          submitLabel="Enviar palpite"
          onSubmit={(order) => send({ kind: 'guess', order })}>
          <Remaining remainingMs={phase.remainingMs} endsAt={endsAt} expiredText={WAITING_ORDER} />
        </OrderPicker>
      );
    case 'sent':
      return (
        <>
          <ThemedText>
            {view.mine
              ? 'Ordem enviada. Agora, mantenha o suspense! Nada de dicas.'
              : 'Palpite enviado. Aguarde os outros.'}
          </ThemedText>
          <Remaining
            remainingMs={phase.remainingMs}
            endsAt={endsAt}
            expiredText={view.mine ? undefined : WAITING_ORDER}
          />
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
function Write({
  recipient,
  send,
}: {
  recipient: Top5Person | null;
  send: (action: Top5Action) => void;
}) {
  const colorOf = useColorOf();
  const [draft, setDraft] = useState<string[]>(() => Array(TOP5_SIZE).fill(''));
  const checked = checkTop5Items(draft);
  return (
    <>
      {recipient ? (
        <>
          <ThemedText type="subtitle">
            Você escreve para <InlinePlayerName name={recipient.nome} color={colorOf(recipient)} />
          </ThemedText>
          <ThemedText>Escreva 5 itens sobre o tema para essa pessoa pôr em ordem.</ThemedText>
        </>
      ) : (
        <ThemedText>Escreva 5 itens sobre o tema. Outro jogador vai pôr em ordem.</ThemedText>
      )}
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

/** TOP-03.1: a lista começa embaralhada, e a pessoa arrasta até ficar na ordem. */
function OrderPicker({
  text,
  items,
  submitLabel,
  onSubmit,
  children,
}: {
  text: string;
  items: string[];
  submitLabel: string;
  onSubmit: (order: number[]) => void;
  children?: ReactNode;
}) {
  const [order, setOrder] = useState(() => items.map((_, i) => i));
  return (
    <>
      {children}
      <ThemedText themeColor="textSecondary">{text}</ThemedText>
      <Top5SortableList items={items} order={order} onChange={setOrder} />
      <PrimaryButton
        label={submitLabel}
        icon={ACTION_ICONS.confirmar}
        onPress={() => onSubmit(order)}
      />
    </>
  );
}

/** TOP-03.3: o tempo da vez. `null` só numa vez aberta por uma versão antiga. */
function Remaining({
  remainingMs,
  endsAt,
  expiredText,
}: {
  remainingMs: number | null;
  endsAt?: number | null;
  /** TOP-03.4: o que falta quando o tempo acaba. */
  expiredText?: string;
}) {
  if (remainingMs === null) {
    return <Notice text="O tempo começa quando a ordem for enviada." />;
  }
  return (
    <Top5Clock
      key={endsAt ?? remainingMs}
      remainingMs={remainingMs}
      endsAt={endsAt}
      expiredText={expiredText}
    />
  );
}

export function Top5Clock({
  remainingMs = 0,
  endsAt,
  expiredText,
}: {
  remainingMs?: number;
  endsAt?: number | null;
  expiredText?: string;
}) {
  const [end] = useState(() => endsAt ?? Date.now() + remainingMs);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  useTicker(true, () => setLeft(Math.max(0, end - Date.now())));
  return (
    <>
      <TimerReadout text={formatRemaining(left)} label="Tempo restante" expired={left === 0} />
      {left === 0 && expiredText && <Notice text={expiredText} />}
    </>
  );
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
  flex: {
    flex: 1,
  },
});
