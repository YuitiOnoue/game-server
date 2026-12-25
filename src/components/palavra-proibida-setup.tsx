import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryPicker, useWordCategories } from '@/components/category-picker';
import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import type { AuthoredWord } from '@/components/group-word-entry';
import { Notice } from '@/components/notice';
import { ProibidaPalavras } from '@/components/online/proibida-palavras';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupCover, SetupFooter } from '@/components/setup-screen';
import { Stepper } from '@/components/stepper';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { WordsSource } from '@/components/words-source';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import {
  lastForbiddenConfig,
  startForbidden,
  type StartForbiddenResult,
} from '@/db/palavra-proibida-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { availableCategory } from '@/domain/dictionary';
import {
  canPlayForbidden,
  DEFAULT_FORBIDDEN_CONFIG,
  DEFAULT_MIME_CONFIG,
  FORBIDDEN_GAME_NAME,
  FORBIDDEN_TURN_OPTIONS,
  MAX_FORBIDDEN_ROUNDS,
  MAX_MIME_TARGET,
  MIME_GAME_NAME,
  type ForbiddenTurnSeconds,
} from '@/domain/palavra-proibida';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useProibidaSala } from '@/hooks/use-proibida-online';
import { useTheme } from '@/hooks/use-theme';

const TURN_LABELS: Record<ForbiddenTurnSeconds, string> = {
  30: '30 s',
  60: '1 min',
  90: '1min30',
  120: '2 min',
};

/** Meta que "Por pontos" traz ao ser escolhida, como no preset Mímica. */
const DEFAULT_TARGET = 10;

const startErrors = (
  mime: boolean,
): Record<Extract<StartForbiddenResult, { ok: false }>['error'], string> => ({
  teams: 'O jogo precisa de 2 ou mais times, cada um com pelo menos 2 jogadores.',
  words: mime ? 'Não há palavras no dicionário.' : 'Não há palavras com proibidas no dicionário.',
  alreadyPlaying: `Já há uma partida de ${mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME} em andamento. Continue pelo menu.`,
});

/**
 * PRO-01 e, com `mime`, MIM-01: times do último sorteio, origem das palavras, tempo, fim da partida
 * e as regras de cada jogo.
 */
export function ForbiddenSetup({
  sessionId,
  mime = false,
  oneDevice,
  onStarted,
}: {
  sessionId: number;
  /** Configura a Mímica, sem palavras proibidas. */
  mime?: boolean;
  /** Partida offline: o jogo fica só neste celular, mesmo com a sala aberta (RF-14.16). */
  oneDevice: boolean;
  onStarted: (matchId: number) => void;
}) {
  const db = useDatabase();
  const theme = useTheme();
  const lastDraw = useLastDraw(db, sessionId);
  const playerColors = usePlayerColors(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const categories = useWordCategories({ requireForbidden: !mime });
  const [config, setConfig] = useState(
    () =>
      lastForbiddenConfig(db, sessionId, mime) ??
      (mime ? DEFAULT_MIME_CONFIG : DEFAULT_FORBIDDEN_CONFIG),
  );
  const [erro, setErro] = useState<string>();
  const [escrevendo, setEscrevendo] = useState(false);
  const sala = useProibidaSala(sessionId, oneDevice);

  // Categoria apagada no meio do caminho volta para "Todas".
  const category = availableCategory(config.category, categories);
  const teams = (lastDraw?.teams ?? []).map((team) => team.map((p) => p.playerId));
  const teamsOk = canPlayForbidden(teams);

  const { groupWords } = config;
  const errors = startErrors(mime);
  const options = config.mime;
  const comecar = (words?: AuthoredWord[]) => {
    const result = startForbidden(db, sessionId, {
      players: players.map((p) => p.id),
      teams,
      config: { ...config, category },
      words,
      oneDevice,
    });
    if (result.ok) onStarted(result.matchId);
    else setErro(errors[result.error]);
  };
  const sortear = () =>
    router.push({
      pathname: '/sessao/[id]/sortear',
      params: { id: String(sessionId), voltar: mime ? 'mimica' : 'proibida' },
    });

  return (
    <>
      {/* PRO-01.7: só quem está nos times escreve. */}
      {escrevendo && groupWords !== undefined && (
        <SetupCover>
          <ProibidaPalavras
            sessionId={sessionId}
            usarSala={sala !== null}
            mime={mime}
            participants={(lastDraw?.teams ?? [])
              .flat()
              .map((p) => ({ id: p.playerId, name: p.name }))}
            colors={playerColors}
            perPlayer={groupWords}
            onDone={(words) => {
              setEscrevendo(false);
              comecar(words);
            }}
            onCancel={() => setEscrevendo(false)}
          />
        </SetupCover>
      )}
      <ThemedText>
        {mime
          ? 'Quem está na vez vê a palavra no próprio celular e faz a mímica para o seu time, sem falar. Cada acerto vale 1 ponto.'
          : 'Quem está na vez descreve a palavra para o próprio time, sem falar nenhuma das proibidas. Cada acerto vale 1 ponto, até o tempo acabar.'}
      </ThemedText>

      {lastDraw && <TeamList teams={lastDraw.teams} playerColors={playerColors} />}
      {!teamsOk && <Notice text={errors.teams} />}
      <PrimaryButton
        label={lastDraw ? 'Sortear outros times' : 'Sortear times'}
        icon="shuffle-variant"
        variant="secondary"
        size="medium"
        onPress={sortear}
      />

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <WordsSource
          groupWords={groupWords}
          onChange={(value) => setConfig({ ...config, groupWords: value })}
        />
        {groupWords !== undefined ? (
          <ThemedText type="small" themeColor="textSecondary">
            {mime
              ? 'Cada um escreve palavras em segredo.'
              : 'Cada um escreve em segredo as palavras e as proibidas delas.'}{' '}
            Um time nunca recebe as palavras que escreveu.
          </ThemedText>
        ) : categories.length === 0 ? (
          <Notice
            text={`${errors.words} Restaure a lista inicial ou adicione palavras em Dicionário, no fim da aba Ferramentas.`}
          />
        ) : (
          <CategoryPicker
            allowAll
            categories={categories}
            value={category}
            onChange={(value) => setConfig({ ...config, category: value })}
          />
        )}
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SegmentedControl<ForbiddenTurnSeconds>
          label="Tempo por vez"
          accessibilityLabel="Tempo por vez"
          options={FORBIDDEN_TURN_OPTIONS.map((s) => ({ value: s, label: TURN_LABELS[s] }))}
          value={config.turnSeconds}
          onChange={(turnSeconds) => setConfig({ ...config, turnSeconds })}
        />
        {options && (
          <>
            <SegmentedControl<'many' | 'one'>
              label="Palavras por vez"
              accessibilityLabel="Palavras por vez"
              options={[
                { value: 'many', label: 'Várias' },
                { value: 'one', label: 'Uma só' },
              ]}
              value={options.oneWord ? 'one' : 'many'}
              onChange={(words) =>
                setConfig({ ...config, mime: { ...options, oneWord: words === 'one' } })
              }
            />
            <ThemedText type="small" themeColor="textSecondary">
              {options.oneWord
                ? 'Quando o time acerta, a vez acaba.'
                : 'O time acerta quantas conseguir até o tempo acabar.'}
            </ThemedText>
            <SegmentedControl<'rounds' | 'points'>
              label="Fim da partida"
              accessibilityLabel="Fim da partida"
              options={[
                { value: 'rounds', label: 'Por rodadas' },
                { value: 'points', label: 'Por pontos' },
              ]}
              value={options.target === null ? 'rounds' : 'points'}
              onChange={(end) =>
                setConfig({
                  ...config,
                  mime: { ...options, target: end === 'points' ? DEFAULT_TARGET : null },
                })
              }
            />
          </>
        )}
        {options && options.target !== null ? (
          <>
            <FieldLabel>Pontos</FieldLabel>
            <Stepper
              label="pontos"
              value={options.target}
              min={1}
              max={MAX_MIME_TARGET}
              onChange={(target) => setConfig({ ...config, mime: { ...options, target } })}
            />
            <ThemedText type="small" themeColor="textSecondary">
              A partida acaba no fim da rodada em que um time chega a essa pontuação. Em cada
              rodada, todos os times jogam uma vez.
            </ThemedText>
          </>
        ) : (
          <>
            <FieldLabel>Rodadas</FieldLabel>
            <Stepper
              label="rodadas"
              value={config.rounds}
              min={1}
              max={MAX_FORBIDDEN_ROUNDS}
              onChange={(rounds) => setConfig({ ...config, rounds })}
            />
            <ThemedText type="small" themeColor="textSecondary">
              Em cada rodada, todos os times jogam uma vez.
            </ThemedText>
          </>
        )}
        {!mime && (
          <CheckboxRow
            label="Falar palavra proibida tira 1 ponto"
            checked={config.penalty}
            onChange={(penalty) => setConfig({ ...config, penalty })}
          />
        )}
      </View>

      {erro && (
        <ThemedText accessibilityRole="alert" themeColor="danger">
          {erro}
        </ThemedText>
      )}

      <SetupFooter>
        <>
          {groupWords !== undefined ? (
            <PrimaryButton
              label="Escrever palavras"
              icon={UTILITY_ICONS.palavras}
              disabled={!teamsOk}
              onPress={() => setEscrevendo(true)}
            />
          ) : (
            <PrimaryButton
              label={`Começar ${mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME}`}
              icon={ACTION_ICONS.comecar}
              disabled={!teamsOk || categories.length === 0}
              onPress={() => comecar()}
            />
          )}
        </>
      </SetupFooter>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
