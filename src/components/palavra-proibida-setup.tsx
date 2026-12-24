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
  FORBIDDEN_TURN_OPTIONS,
  MAX_FORBIDDEN_ROUNDS,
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

const NO_WORDS = 'Não há palavras com proibidas no dicionário.';

const START_ERRORS: Record<Extract<StartForbiddenResult, { ok: false }>['error'], string> = {
  teams: 'O jogo precisa de 2 ou mais times, cada um com pelo menos 2 jogadores.',
  words: NO_WORDS,
  alreadyPlaying: 'Já há uma partida de Palavra proibida em andamento. Continue pelo menu.',
};

/** PRO-01: times do último sorteio, origem das palavras, tempo, rodadas e penalidade. */
export function ForbiddenSetup({
  sessionId,
  oneDevice,
  onStarted,
}: {
  sessionId: number;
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
  const categories = useWordCategories({ requireForbidden: true });
  const [config, setConfig] = useState(
    () => lastForbiddenConfig(db, sessionId) ?? DEFAULT_FORBIDDEN_CONFIG,
  );
  const [erro, setErro] = useState<string>();
  const [escrevendo, setEscrevendo] = useState(false);
  const sala = useProibidaSala(sessionId, oneDevice);

  // Categoria apagada no meio do caminho volta para "Todas".
  const category = availableCategory(config.category, categories);
  const teams = (lastDraw?.teams ?? []).map((team) => team.map((p) => p.playerId));
  const teamsOk = canPlayForbidden(teams);

  const { groupWords } = config;
  const comecar = (words?: AuthoredWord[]) => {
    const result = startForbidden(db, sessionId, {
      players: players.map((p) => p.id),
      teams,
      config: { ...config, category },
      words,
      oneDevice,
    });
    if (result.ok) onStarted(result.matchId);
    else setErro(START_ERRORS[result.error]);
  };
  const sortear = () =>
    router.push({
      pathname: '/sessao/[id]/sortear',
      params: { id: String(sessionId), voltar: 'proibida' },
    });

  return (
    <>
      {/* PRO-01.7: só quem está nos times escreve. */}
      {escrevendo && groupWords !== undefined && (
        <SetupCover>
          <ProibidaPalavras
            sessionId={sessionId}
            usarSala={sala !== null}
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
        Quem está na vez descreve a palavra para o próprio time, sem falar nenhuma das proibidas.
        Cada acerto vale 1 ponto, até o tempo acabar.
      </ThemedText>

      {lastDraw && <TeamList teams={lastDraw.teams} playerColors={playerColors} />}
      {!teamsOk && <Notice text={START_ERRORS.teams} />}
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
            Cada um escreve em segredo as palavras e as proibidas delas. Um time nunca recebe as
            palavras que escreveu.
          </ThemedText>
        ) : categories.length === 0 ? (
          <Notice
            text={`${NO_WORDS} Restaure a lista inicial ou adicione palavras em Dicionário, no fim da aba Ferramentas.`}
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
        <CheckboxRow
          label="Falar palavra proibida tira 1 ponto"
          checked={config.penalty}
          onChange={(penalty) => setConfig({ ...config, penalty })}
        />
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
              label="Começar Palavra proibida"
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
