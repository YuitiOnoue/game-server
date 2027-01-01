import { router } from 'expo-router';
import { useState } from 'react';

import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupFooter } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import {
  activeMostLikely,
  mostLikelyQuestionsQuery,
  startMostLikely,
} from '@/db/quem-e-mais-provavel-repository';
import { mostLikelyGames, mostLikelyQuestions, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { gameSummary } from '@/domain/game-guides';
import { situacao } from '@/domain/online/lobby';
import {
  DEFAULT_MOST_LIKELY_CONFIG,
  MAX_MOST_LIKELY_PLAYERS,
  MIN_MOST_LIKELY_PLAYERS,
  MOST_LIKELY_COUNTS,
  MOST_LIKELY_TIMERS,
  type MostLikelyConfig,
} from '@/domain/quem-e-mais-provavel';
import {
  DEFAULT_MOST_LIKELY_CATEGORIES,
  MOST_LIKELY_CATEGORIES,
  mostLikelyQuestionBank,
  type MostLikelyCategory,
} from '@/domain/quem-e-mais-provavel-questions';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useJogoNaSala } from '@/hooks/use-sala-do-jogo';
import { useSessionRoom } from '@/hooks/use-session-room';

/** QMP-01: configuração compartilhada pela Partida online e pelo Jogar de novo. */
export function MostLikelySetup({
  sessionId,
  onStarted,
}: {
  sessionId: number;
  onStarted: (id: number) => void;
}) {
  const db = useDatabase();
  const room = useSessionRoom(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const active = useDbQuery(() => activeMostLikely(db, sessionId), [mostLikelyGames], sessionId);
  const custom = useDbQuery(() => mostLikelyQuestionsQuery(db).all(), [mostLikelyQuestions]);
  const slots = usePlayerColorSlots(sessionId);
  const other = useJogoNaSala(db, sessionId, room?.codigo ?? null);
  const [categories, setCategories] = useState<readonly MostLikelyCategory[]>(
    DEFAULT_MOST_LIKELY_CATEGORIES,
  );
  const [includeCustom, setIncludeCustom] = useState(true);
  const [config, setConfig] = useState<MostLikelyConfig>(DEFAULT_MOST_LIKELY_CONFIG);
  const [failed, setFailed] = useState(false);
  const bank = mostLikelyQuestionBank(categories, includeCustom ? custom.map((q) => q.text) : []);
  const connectedIds = room
    ? players
        .filter((p) => p.id === room.hostId || situacao(room.lobby, p.id) === 'conectado')
        .map((p) => p.id)
    : [];
  const blocked =
    players.length < MIN_MOST_LIKELY_PLAYERS
      ? 'São necessários pelo menos três jogadores.'
      : players.length > MAX_MOST_LIKELY_PLAYERS
        ? `A partida aceita até ${MAX_MOST_LIKELY_PLAYERS} jogadores.`
        : !room || room.conexao !== 'conectada'
          ? 'Abra a sala online e aguarde a conexão.'
          : !connectedIds.includes(room.hostId) || connectedIds.length !== players.length
            ? 'Cada jogador precisa entrar com o próprio aparelho.'
            : other
              ? `${other} está em andamento na sala.`
              : !bank.length
                ? 'Escolha pelo menos uma categoria ou inclua perguntas próprias.'
                : null;

  function start() {
    if (active) return onStarted(active.id);
    if (blocked || !room) return;
    const id = startMostLikely(db, sessionId, {
      roomCode: room.codigo,
      hostId: room.hostId,
      players: players.map(({ id, name }) => ({ id, name, cor: slots[id] })),
      connectedIds,
      config,
      bank,
    });
    if (id === null) setFailed(true);
    else onStarted(id);
  }

  return (
    <>
      <ThemedText>{gameSummary('quem-e-mais-provavel')}</ThemedText>
      {!active && (
        <>
          <Card>
            <FieldLabel>Categorias das sugestões</FieldLabel>
            {MOST_LIKELY_CATEGORIES.map((category) => (
              <CheckboxRow
                key={category}
                label={category}
                checked={categories.includes(category)}
                onChange={(checked) =>
                  setCategories((current) =>
                    checked ? [...current, category] : current.filter((item) => item !== category),
                  )
                }
              />
            ))}
            {custom.length > 0 && (
              <CheckboxRow
                label="Incluir perguntas próprias"
                checked={includeCustom}
                onChange={setIncludeCustom}
              />
            )}
            <PrimaryButton
              label="Banco de perguntas"
              icon="book-open-outline"
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/perguntas-provaveis',
                  params: { id: String(sessionId) },
                })
              }
            />
          </Card>
          <Card>
            <SegmentedControl
              label="Duração"
              accessibilityLabel="Duração"
              wrap
              value={config.count}
              options={MOST_LIKELY_COUNTS.map((value) => ({
                value,
                label: value === 0 ? 'Dinâmica' : `${value} perguntas`,
              }))}
              onChange={(count) => setConfig({ ...config, count })}
            />
            <SegmentedControl
              label="Resultado"
              accessibilityLabel="Resultado"
              value={config.resultMode}
              options={[
                {
                  value: 'open',
                  label: 'Aberto',
                  description:
                    'O grupo vê os totais e quem pontuou. Com uma única pessoa mais votada, dá para deduzir em quem essas pessoas votaram.',
                },
                {
                  value: 'hidden',
                  label: 'Oculto',
                  description:
                    'Por pergunta, o grupo vê só quem foi mais votado. O placar final pode revelar quem pontuou se houver uma única pergunta concluída.',
                },
              ]}
              onChange={(resultMode) => setConfig({ ...config, resultMode })}
            />
            <CheckboxRow
              label="Usar cronômetro"
              checked={config.seconds > 0}
              onChange={(checked) => setConfig({ ...config, seconds: checked ? 30 : 0 })}
            />
            {config.seconds !== 0 && (
              <SegmentedControl<typeof config.seconds>
                label="Tempo por pergunta"
                accessibilityLabel="Tempo por pergunta"
                options={MOST_LIKELY_TIMERS.filter((value) => value !== 0).map((value) => ({
                  value,
                  label: `${value} s`,
                }))}
                value={config.seconds}
                onChange={(seconds) => setConfig({ ...config, seconds })}
              />
            )}
          </Card>
        </>
      )}
      <SetupFooter>
        {!active && (blocked || failed) && (
          <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
            {blocked ?? 'A partida não pôde começar. Confira os jogadores e a sala.'}
          </ThemedText>
        )}
        <PrimaryButton
          label={active ? 'Continuar Quem é mais provável?' : 'Começar Quem é mais provável?'}
          icon={ACTION_ICONS.comecar}
          disabled={!active && !!blocked}
          onPress={start}
        />
      </SetupFooter>
    </>
  );
}
