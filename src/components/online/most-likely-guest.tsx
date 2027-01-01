import { useEffect, useState } from 'react';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import {
  MOST_LIKELY_IMAGE_QUESTIONS,
  MostLikelyFinalScore,
  MostLikelyShare,
} from '@/components/online/most-likely-result';
import {
  MostLikelyQuestionDialog,
  MostLikelyResultCard,
  MostLikelyRound,
  MostLikelyWriting,
} from '@/components/online/most-likely-round';
import {
  mostLikelyMessage,
  type MostLikelyAction,
  type TelaMostLikely,
} from '@/domain/online/quem-e-mais-provavel';
import type { MostLikelyResult } from '@/domain/quem-e-mais-provavel';
import type { SalaConvidado } from '@/utils/sala-convidado';

export function MostLikelyGuest({
  view,
  sala,
  conectado,
}: {
  view: TelaMostLikely;
  sala: SalaConvidado;
  conectado: boolean;
}) {
  const [choice, setChoice] = useState<{ round: number; player: number }>();
  const [sent, setSent] = useState<number>();
  const selected = choice?.round === view.round ? choice.player : undefined;
  if (view.phase === 'finished')
    return <GuestResults view={view} sala={sala} conectado={conectado} />;
  const question = {
    connected: conectado,
    subscribe: sala.ouvirMostLikely,
    request: (action: MostLikelyAction) => sala.enviar(mostLikelyMessage(view.id, action)),
  };
  if (view.phase === 'writing') return <MostLikelyWriting view={view} {...question} />;
  return (
    <>
      <MostLikelyRound
        view={view}
        choice={selected}
        onChoice={(player) => setChoice({ round: view.round, player })}
      />
      {view.phase === 'voting' && !view.confirmed && (
        <PrimaryButton
          label="Confirmar voto"
          icon={ACTION_ICONS.confirmar}
          disabled={selected === undefined || sent === view.round}
          onPress={() => {
            if (selected === undefined) return;
            sala.jogar(
              mostLikelyMessage(view.id, { kind: 'vote', round: view.round, choice: selected }),
            );
            setSent(view.round);
          }}
        />
      )}
      <MostLikelyQuestionDialog {...question} />
    </>
  );
}

function GuestResults({
  view,
  sala,
  conectado,
}: {
  view: TelaMostLikely;
  sala: SalaConvidado;
  conectado: boolean;
}) {
  const [pages, setPages] = useState<Record<number, MostLikelyResult>>({});
  const [page, setPage] = useState(0);
  const [prepare, setPrepare] = useState(false);
  const [slow, setSlow] = useState(false);
  const count = view.resultCount;
  const resultAt = (i: number) => pages[i] ?? (i === view.resultPage ? view.results[0] : undefined);
  const result = resultAt(page);
  const forImage = Array.from(
    { length: Math.min(count, MOST_LIKELY_IMAGE_QUESTIONS) },
    (_, i) => i,
  );
  const imageResults = forImage.map(resultAt).filter((r): r is MostLikelyResult => r !== undefined);
  const imageReady = imageResults.length === forImage.length;

  useEffect(
    () =>
      sala.ouvirMostLikely((reply) => {
        if (
          reply.kind !== 'view' ||
          reply.view.id !== view.id ||
          reply.view.resultPage === undefined ||
          !reply.view.results[0]
        )
          return;
        const { resultPage, results } = reply.view;
        setPages((old) => ({ ...old, [resultPage]: results[0] }));
      }),
    [sala, view.id],
  );

  useEffect(() => {
    if (slow || ((!prepare || imageReady) && result)) return;
    const timeout = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timeout);
  }, [imageReady, page, prepare, result, slow]);

  const request = (index: number) =>
    sala.enviar(mostLikelyMessage(view.id, { kind: 'page', page: index }));
  const go = (index: number) => {
    setSlow(false);
    setPage(index);
    if (!resultAt(index)) request(index);
  };
  const share = () => {
    setPrepare(true);
    setSlow(false);
    for (const index of forImage.filter((i) => !resultAt(i))) request(index);
  };

  if (!count || !view.scores) return <Notice text="A partida terminou sem perguntas concluídas." />;
  return (
    <>
      <MostLikelyFinalScore players={view.players} scores={view.scores} />
      {imageReady ? (
        <MostLikelyShare
          players={view.players}
          scores={view.scores}
          results={imageResults}
          total={count}
        />
      ) : (
        <PrimaryButton
          label={prepare && !slow ? 'Preparando imagem…' : 'Preparar imagem'}
          icon={ACTION_ICONS.compartilhar}
          variant="secondary"
          disabled={!conectado || (prepare && !slow)}
          onPress={share}
        />
      )}
      <ThemedText>
        Pergunta {page + 1} de {count}
      </ThemedText>
      {result ? (
        <MostLikelyResultCard players={view.players} result={result} />
      ) : (
        <Notice text={slow ? 'A resposta ainda não chegou.' : 'Buscando pergunta…'} />
      )}
      {!result && slow && (
        <PrimaryButton
          label="Buscar novamente"
          icon={ACTION_ICONS.tentarDeNovo}
          variant="secondary"
          disabled={!conectado}
          onPress={() => go(page)}
        />
      )}
      {page > 0 && (
        <PrimaryButton
          label="Pergunta anterior"
          icon="arrow-left-circle-outline"
          variant="secondary"
          disabled={!conectado && !resultAt(page - 1)}
          onPress={() => go(page - 1)}
        />
      )}
      {page + 1 < count && (
        <PrimaryButton
          label="Próxima pergunta"
          icon="arrow-right-circle-outline"
          variant="secondary"
          disabled={!conectado && !resultAt(page + 1)}
          onPress={() => go(page + 1)}
        />
      )}
    </>
  );
}
