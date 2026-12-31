import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { initialOf, PlayerPawn } from '@/components/player-pawns';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { PlayerColors, Radius, Spacing } from '@/constants/theme';
import type { PublicScore, SharedScoreView } from '@/domain/online/shared-score';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { pieceColors } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type MatchView = Extract<SharedScoreView, { tela: 'partida-compartilhada' }>;
type SharedTimer = NonNullable<MatchView['timer']>;

function GuestClock({ timer }: { timer: SharedTimer }) {
  const [secondsLeft, setSecondsLeft] = useState(timer.remainingMs);
  // Cada amostra do host inicia a contagem usando apenas o relógio local do convidado.
  const [deadline] = useState(() =>
    timer.endsAt === null ? null : Date.now() + timer.remainingMs,
  );
  useTicker(deadline !== null && secondsLeft > 0, () => {
    if (deadline !== null) setSecondsLeft(Math.max(0, deadline - Date.now()));
  });
  return (
    <TimerReadout
      label="Tempo restante"
      text={formatRemaining(secondsLeft)}
      expired={secondsLeft === 0}
    />
  );
}

/** No peão do placar: a inicial da pessoa ou o número do time, como no celular do host. */
function pawnOf({ key, name, cor }: PublicScore) {
  if (!key.startsWith('t:')) return { symbol: initialOf(name), slot: cor };
  const team = Number(key.slice(2));
  return { symbol: `${team + 1}`, slot: team };
}

/** De quem é a vez. No aparelho de quem joga, vira um painel grande na cor dele ou do time. */
function Turn({
  view: { turn, turnOwner, next, scores, ownKey },
  nome,
}: {
  view: MatchView;
  nome?: string;
}) {
  const own = turnOwner === 'you' || turnOwner === 'team';
  const ownScore = scores.find(({ key }) => key === ownKey);
  const panel = pieceColors(ownScore && pawnOf(ownScore).slot);
  return (
    <View
      style={[
        styles.turn,
        own && [styles.ownTurn, { backgroundColor: panel.bg, borderBottomColor: panel.edge }],
      ]}>
      <ThemedText
        type={own ? 'title' : 'subtitle'}
        style={[styles.center, own && styles.onTurn]}
        accessibilityLiveRegion="polite">
        {turnOwner === 'you'
          ? nome === undefined
            ? 'Sua vez!'
            : `Sua vez, ${nome}!`
          : turnOwner === 'team'
            ? 'Vez do seu time!'
            : `Vez de ${turn}`}
      </ThemedText>
      {next && (
        <ThemedText style={[styles.next, own && styles.onTurn]}>
          {next.owner === 'you'
            ? 'Você é o próximo'
            : next.owner === 'team'
              ? 'Seu time é o próximo'
              : `Próximo: ${next.name}`}
        </ThemedText>
      )}
    </View>
  );
}

/** Pontos de cada um, em letra grande, com a linha de quem vê marcada. */
export function ScoreRows({ scores, ownKey }: { scores: PublicScore[]; ownKey?: string }) {
  const theme = useTheme();
  return (
    <View>
      {scores.map((score) => {
        const { key, name, points } = score;
        const own = key === ownKey;
        const ownLabel = key.startsWith('t:') ? 'Seu time' : 'Você';
        return (
          <View
            key={key}
            style={[styles.row, own && { backgroundColor: theme.accentSoft }]}
            accessible
            accessibilityLabel={`Pontos de ${name}${own ? ` (${ownLabel.toLowerCase()})` : ''}: ${points}`}>
            <PlayerPawn {...pawnOf(score)} size={32} />
            <View style={styles.name}>
              <ThemedText style={[styles.nameText, own && { color: theme.onAccentSoft }]}>
                {name}
              </ThemedText>
              {own && (
                <ThemedText type="smallBold" style={{ color: theme.onAccentSoft }}>
                  {ownLabel}
                </ThemedText>
              )}
            </View>
            <ThemedText type="subtitle" style={own && { color: theme.onAccentSoft }}>
              {points}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Partida livre aberta no host: vez, cronômetro e pontos. `nome` é o do dono do aparelho; falta com
 * o host num app mais antigo.
 */
export function SharedScore({ view, nome }: { view: MatchView; nome?: string }) {
  return (
    <View style={styles.content}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.center}
        accessibilityRole="header">
        {view.title}
      </ThemedText>
      {!!view.turn && <Turn view={view} nome={nome} />}
      {view.timer && (
        <GuestClock key={`${view.timer.endsAt}:${view.timer.remainingMs}`} timer={view.timer} />
      )}
      <ScoreRows scores={view.scores} ownKey={view.ownKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', gap: Spacing.three },
  center: { textAlign: 'center' },
  turn: { gap: Spacing.one },
  ownTurn: { padding: Spacing.three, borderRadius: Radius.panel, borderBottomWidth: 7 },
  onTurn: { color: PlayerColors.onFill },
  next: { fontSize: 20, lineHeight: 28, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.small,
  },
  name: { flex: 1 },
  nameText: { fontSize: 24, lineHeight: 32, fontWeight: 600 },
});
