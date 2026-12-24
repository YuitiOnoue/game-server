import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { Spacing } from '@/constants/theme';
import type { SharedScoreView } from '@/domain/online/shared-score';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { useTheme } from '@/hooks/use-theme';

type SharedTimer = NonNullable<
  Extract<SharedScoreView, { tela: 'partida-compartilhada' }>['timer']
>;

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

type MatchView = Extract<SharedScoreView, { tela: 'partida-compartilhada' }>;

/** De quem é a vez. No aparelho de quem joga, vira um aviso grande e colorido. */
function Turn({ view: { turn, turnOwner, next }, nome }: { view: MatchView; nome?: string }) {
  const theme = useTheme();
  const own = turnOwner === 'you' || turnOwner === 'team';
  return (
    <View style={[styles.turn, own && [styles.ownTurn, { backgroundColor: theme.accent }]]}>
      <ThemedText
        type={own ? 'title' : 'subtitle'}
        style={[styles.center, own && { color: theme.onAccent }]}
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
        <ThemedText style={[styles.next, own && { color: theme.onAccent }]}>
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

/** `nome`: dono do aparelho; falta com o host num app mais antigo. */
export function SharedScore({ view, nome }: { view: SharedScoreView; nome?: string }) {
  const theme = useTheme();
  const match = view.tela === 'partida-compartilhada' ? view : null;
  return (
    <View style={styles.content}>
      {match ? (
        <>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.center}
            accessibilityRole="header">
            {match.title}
          </ThemedText>
          {!!match.turn && <Turn view={match} nome={nome} />}
          {match.timer && (
            <GuestClock
              key={`${match.timer.endsAt}:${match.timer.remainingMs}`}
              timer={match.timer}
            />
          )}
        </>
      ) : (
        <ThemedText type="title">Pontos no Impostor</ThemedText>
      )}
      <View>
        {view.scores.map(({ key, name, points }) => {
          const own = key === match?.ownKey;
          const ownLabel = key.startsWith('t:') ? 'Seu time' : 'Você';
          return (
            <View
              key={key}
              style={[styles.row, own && { backgroundColor: theme.accentSoft }]}
              accessible
              accessibilityLabel={`Pontos de ${name}${own ? ` (${ownLabel.toLowerCase()})` : ''}: ${points}`}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', gap: Spacing.three },
  center: { textAlign: 'center' },
  turn: { gap: Spacing.one },
  ownTurn: { padding: Spacing.three, borderRadius: Spacing.three },
  next: { fontSize: 20, lineHeight: 28, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  name: { flex: 1 },
  nameText: { fontSize: 24, lineHeight: 32, fontWeight: 600 },
});
