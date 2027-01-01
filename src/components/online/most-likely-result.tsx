import { Notice } from '@/components/notice';
import { ShareResultImage } from '@/components/online/share-result-image';
import { MostLikelyResultCard, MostLikelyScores } from '@/components/online/most-likely-round';
import type { TelaMostLikely } from '@/domain/online/quem-e-mais-provavel';
import { MOST_LIKELY, type MostLikelyResult as Result } from '@/domain/quem-e-mais-provavel';

export const MOST_LIKELY_IMAGE_QUESTIONS = 5;
type Players = TelaMostLikely['players'];
type Scores = NonNullable<TelaMostLikely['scores']>;

export function MostLikelyFinalScore({ players, scores }: { players: Players; scores: Scores }) {
  if (!scores.length) return null;
  const max = Math.max(...scores.map((score) => score.points));
  const leaders = scores
    .filter((score) => score.points === max)
    .map(({ id }) => players.find((p) => p.id === id)?.name)
    .filter(Boolean);
  return (
    <>
      <Notice
        tone="success"
        text={leaders.length === 1 ? `${leaders[0]} venceu` : `Empate: ${leaders.join(', ')}`}
      />
      <MostLikelyScores players={players} scores={scores} title="Placar final" />
    </>
  );
}

export function MostLikelyShare({
  players,
  scores,
  results,
  total,
}: {
  players: Players;
  scores: Scores;
  results: Result[];
  total: number;
}) {
  if (!total) return null;
  const name = (id: number) => players.find((p) => p.id === id)?.name ?? 'Jogador';
  const placement = [...scores]
    .sort((a, b) => b.points - a.points)
    .map(({ id, points }) => ({
      player: players.find((p) => p.id === id) ?? { name: name(id) },
      points,
    }));
  const items = results.slice(0, MOST_LIKELY_IMAGE_QUESTIONS).map((result) => {
    const leaders = `Mais votados: ${result.leaders.map(name).join(', ')}`;
    const details =
      result.mode === 'hidden'
        ? leaders
        : [
            leaders,
            `Totais: ${result.totals.map((p) => `${name(p.id)} ${p.votes}`).join(', ')}`,
            `Pontuaram: ${result.scorers.map(name).join(', ')}`,
          ].join(' · ');
    return { text: result.question, detail: details };
  });
  const more = (count: number) => `e mais ${count} ${count === 1 ? 'pergunta' : 'perguntas'}`;
  return (
    <ShareResultImage
      key={JSON.stringify({ items, placement })}
      fileName="quem-e-mais-provavel"
      text={[
        MOST_LIKELY,
        'Placar final',
        ...placement.map(({ player, points }) => `${player.name}: ${points}`),
        ...items.map((item) => `${item.text} ${item.detail}`),
        ...(total > items.length ? [more(total - items.length)] : []),
      ].join('\n')}
      content={{
        game: MOST_LIKELY,
        title: 'Resultado da partida',
        highlights: [],
        noHighlights: total === 1 ? '1 pergunta concluída' : `${total} perguntas concluídas`,
        scores: placement,
        items,
        total,
        more,
      }}
    />
  );
}

export function MostLikelyFullResult({
  players,
  scores,
  results,
}: {
  players: Players;
  scores: Scores;
  results: Result[];
}) {
  return (
    <>
      <MostLikelyFinalScore players={players} scores={scores} />
      <MostLikelyShare players={players} scores={scores} results={results} total={results.length} />
      {results.map((result) => (
        <MostLikelyResultCard key={result.round} players={players} result={result} />
      ))}
    </>
  );
}
