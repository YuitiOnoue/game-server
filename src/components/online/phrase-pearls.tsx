import { StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { PearlsView, PearlView } from '@/domain/online/adivinhe-a-frase';
import { formatSeconds } from '@/domain/timer';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

const time = (elapsedMs: number) => formatSeconds(Math.floor(elapsedMs / 1000));

const votesText = (votes: number) =>
  votes === 0 ? 'Sem votação' : votes === 1 ? '1 voto' : `${votes} votos`;

/** FRA-05: frases que saíram na partida, no celular do host e no dos convidados. */
export function PhrasePearls({ view }: { view: PearlsView }) {
  const { fastest, slowest, pearls, omitted } = view;
  return (
    <View style={styles.list}>
      {fastest ? (
        <Highlight label="Acerto mais rápido" highlight={fastest} />
      ) : (
        <Notice text="Ninguém acertou nesta partida." />
      )}
      {slowest && <Highlight label="Acerto mais demorado" highlight={slowest} />}
      {omitted > 0 && (
        <Notice text="A partida foi longa. As primeiras frases estão só no celular do host." />
      )}
      {pearls.map((pearl, index) => (
        <PearlCard key={index} pearl={pearl} />
      ))}
    </View>
  );
}

function PlayerName({ player }: { player: PearlView['turn'] }) {
  const colorAt = usePlayerPalette();
  return (
    <InlinePlayerName
      name={player.name}
      color={player.cor === undefined ? undefined : colorAt(player.cor)}
    />
  );
}

function Highlight({
  label,
  highlight: { player, elapsedMs },
}: {
  label: string;
  highlight: NonNullable<PearlsView['fastest']>;
}) {
  return (
    <Notice
      tone="success"
      accessibilityLabel={`${label}: ${player.name}, ${time(elapsedMs)}`}
      text={
        <>
          {label}: <PlayerName player={player} />, {time(elapsedMs)}
        </>
      }
    />
  );
}

function PearlCard({ pearl }: { pearl: PearlView }) {
  const theme = useTheme();
  const { turn, author, text, votes, elapsedMs, guessed } = pearl;
  const outcome = guessed ? `Acertou em ${time(elapsedMs)}` : 'Não acertou';
  return (
    <View
      accessible
      accessibilityLabel={`${text}. Vez de ${turn.name}. Escrita por ${author.name}. ${votesText(votes)}. ${outcome}.`}
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="subtitle" style={styles.phrase}>
        {text}
      </ThemedText>
      <ThemedText>
        Vez de <PlayerName player={turn} />
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Escrita por <PlayerName player={author} />
      </ThemedText>
      <ThemedText type="smallBold">
        {outcome} · {votesText(votes)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { alignSelf: 'stretch', gap: Spacing.three },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.one },
  phrase: { fontSize: 22, lineHeight: 28 },
});
