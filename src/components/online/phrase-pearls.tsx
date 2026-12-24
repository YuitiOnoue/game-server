import { StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import type { ResultImageContent } from '@/components/online/result-image';
import { ShareResultImage } from '@/components/online/share-result-image';
import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { PearlsView, PearlView } from '@/domain/online/adivinhe-a-frase';
import {
  imagePearls,
  morePearlsText,
  outcomeText,
  pearlsText,
  pearlTime,
  votesText,
} from '@/domain/online/phrase-pearls-image';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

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
      <SharePearls view={view} />
      {omitted > 0 && (
        <Notice text="A partida foi longa. As primeiras frases estão só no celular do host." />
      )}
      {pearls.map((pearl, index) => (
        <PearlCard key={index} pearl={pearl} />
      ))}
    </View>
  );
}

/** FRA-05.4: só entram na imagem as frases mais votadas. */
function SharePearls({ view }: { view: PearlsView }) {
  const { pearls, total } = imagePearls(view);
  if (total === 0) return null;
  const highlights: ResultImageContent['highlights'] = [];
  for (const [label, highlight] of [
    ['Acerto mais rápido', view.fastest],
    ['Acerto mais demorado', view.slowest],
  ] as const) {
    if (highlight)
      highlights.push({ label, value: pearlTime(highlight.elapsedMs), player: highlight.player });
  }
  return (
    <ShareResultImage
      key={JSON.stringify(view)}
      fileName="perolas-da-partida"
      text={pearlsText(view)}
      content={{
        game: 'Adivinhe a frase',
        title: 'Pérolas da partida',
        highlights,
        noHighlights: 'Ninguém acertou nesta partida.',
        items: pearls.map((pearl) => ({
          text: pearl.text,
          from: pearl.author,
          to: pearl.turn,
          detail: `${outcomeText(pearl)} · ${votesText(pearl.votes)}`,
        })),
        total,
        more: morePearlsText,
      }}
    />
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
      accessibilityLabel={`${label}: ${player.name}, ${pearlTime(elapsedMs)}`}
      text={
        <>
          {label}: <PlayerName player={player} />, {pearlTime(elapsedMs)}
        </>
      }
    />
  );
}

function PearlCard({ pearl }: { pearl: PearlView }) {
  const theme = useTheme();
  const { turn, author, text, votes } = pearl;
  const outcome = outcomeText(pearl);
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
