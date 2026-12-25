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
import { gameSummary } from '@/domain/game-guides';
import {
  canPlayForbidden,
  DEFAULT_FORBIDDEN_CONFIG,
  DEFAULT_MIME_CONFIG,
  DEFAULT_ONLINE_ALERT,
  FORBIDDEN_GAME_NAME,
  FORBIDDEN_TURN_OPTIONS,
  isSolo,
  MAX_FORBIDDEN_PENALTY,
  MAX_FORBIDDEN_ROUNDS,
  MAX_MIME_TARGET,
  MIN_FORBIDDEN_PLAYERS,
  MIN_SOLO_PLAYERS,
  MIME_GAME_NAME,
  penaltyPoints,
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

/** PRO-07.1, MIM-06.1: sem times, todos jogam uma vez em cada rodada, e uma só já é longa. */
const SOLO_ROUNDS = 1;

/** Meta que "Por pontos" traz ao ser escolhida, como no preset Mímica. */
const DEFAULT_TARGET = 10;

const startErrors = (
  mime: boolean,
): Record<Extract<StartForbiddenResult, { ok: false }>['error'], string> => ({
  teams: 'O jogo precisa de 2 ou mais times, cada um com pelo menos 2 jogadores.',
  players: `O jogo sem times precisa de ${MIN_SOLO_PLAYERS} ou mais jogadores.`,
  words: mime ? 'Não há palavras no dicionário.' : 'Não há palavras com proibidas no dicionário.',
  alreadyPlaying: `Já há uma partida de ${mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME} em andamento. Continue pelo menu.`,
});

/**
 * PRO-01, PRO-07.1 e, com `mime`, MIM-01 e MIM-06.1: times do último sorteio, origem das palavras, tempo, fim da partida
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
  const defaults = mime ? DEFAULT_MIME_CONFIG : DEFAULT_FORBIDDEN_CONFIG;
  const [config, setConfig] = useState(
    () =>
      lastForbiddenConfig(db, sessionId, mime) ??
      (!oneDevice && players.length < MIN_FORBIDDEN_PLAYERS
        ? { ...defaults, solo: true, rounds: SOLO_ROUNDS }
        : defaults),
  );
  const [erro, setErro] = useState<string>();
  const [escrevendo, setEscrevendo] = useState(false);
  const sala = useProibidaSala(sessionId, oneDevice);

  // Categoria apagada no meio do caminho volta para "Todas".
  const category = availableCategory(config.category, categories);
  const teams = (lastDraw?.teams ?? []).map((team) => team.map((p) => p.playerId));
  const solo = isSolo({ config, oneDevice });
  const ready = solo ? players.length >= MIN_SOLO_PLAYERS : canPlayForbidden(teams);

  const { groupWords } = config;
  const errors = startErrors(mime);
  const options = config.mime;
  const alert = config.alert ?? DEFAULT_ONLINE_ALERT;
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
      {/* PRO-01.7, PRO-07.5: só quem está nos times escreve ou, sem times, todos. */}
      {escrevendo && groupWords !== undefined && (
        <SetupCover>
          <ProibidaPalavras
            sessionId={sessionId}
            usarSala={sala !== null}
            mime={mime}
            participants={
              solo
                ? players
                : (lastDraw?.teams ?? []).flat().map((p) => ({ id: p.playerId, name: p.name }))
            }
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
      <ThemedText>{gameSummary(mime ? 'mimica' : 'palavra-proibida', oneDevice)}</ThemedText>

      {!oneDevice && (
        <SegmentedControl<'teams' | 'solo'>
          label="Times"
          accessibilityLabel="Times"
          options={[
            {
              value: 'teams',
              label: 'Com times',
              description: `Só o time de quem ${mime ? 'faz a mímica' : 'descreve'} adivinha.`,
            },
            {
              value: 'solo',
              label: 'Sem times',
              description: `Cada um por si: todos adivinham. Ganham 1 ponto quem acertou e quem ${mime ? 'fez a mímica' : 'descreveu'}.`,
            },
          ]}
          value={solo ? 'solo' : 'teams'}
          onChange={(value) => {
            if ((value === 'solo') === solo) return;
            setConfig({
              ...config,
              solo: value === 'solo',
              rounds: value === 'solo' ? SOLO_ROUNDS : defaults.rounds,
            });
          }}
        />
      )}
      {!solo && lastDraw && <TeamList teams={lastDraw.teams} playerColors={playerColors} />}
      {!ready && <Notice text={solo ? errors.players : errors.teams} />}
      {!solo && (
        <PrimaryButton
          label={lastDraw ? 'Sortear outros times' : 'Sortear times'}
          icon="shuffle-variant"
          variant="secondary"
          size="medium"
          onPress={sortear}
        />
      )}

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
            {solo
              ? `Ninguém ${mime ? 'faz a mímica das' : 'descreve as'} palavras que escreveu.`
              : 'Um time nunca recebe as palavras que escreveu.'}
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
                ? `Quando ${solo ? 'alguém' : 'o time'} acerta, a vez acaba.`
                : `${solo ? 'O grupo' : 'O time'} acerta quantas conseguir até o tempo acabar.`}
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
              A partida acaba no fim da rodada em que {solo ? 'alguém' : 'um time'} chega a essa
              pontuação. Em cada rodada,{' '}
              {solo ? 'todos fazem a mímica uma vez.' : 'todos os times jogam uma vez.'}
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
              {solo
                ? `Em cada rodada, todos ${mime ? 'fazem a mímica' : 'descrevem'} uma vez.`
                : 'Em cada rodada, todos os times jogam uma vez.'}
            </ThemedText>
          </>
        )}
        {!mime && (
          <>
            <FieldLabel>Pontos perdidos por palavra proibida</FieldLabel>
            <Stepper
              label="pontos perdidos"
              value={penaltyPoints(config)}
              min={0}
              max={MAX_FORBIDDEN_PENALTY}
              onChange={(penalty) => setConfig({ ...config, penalty })}
            />
          </>
        )}
      </View>

      {!mime && !oneDevice && (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          {!solo && (
            <>
              <CheckboxRow
                label="Outro time pode ver a palavra"
                checked={!config.hideFromOthers}
                onChange={(see) => setConfig({ ...config, hideFromOthers: !see })}
              />
              <ThemedText type="small" themeColor="textSecondary">
                {config.hideFromOthers
                  ? 'Só quem descreve vê a palavra e marca se falou uma proibida.'
                  : 'O outro time segura para ver a palavra e avisa se falarem uma proibida.'}
              </ThemedText>
            </>
          )}
          <FieldLabel>Quando o tempo acabar</FieldLabel>
          <CheckboxRow
            label="Som"
            checked={alert.sound}
            onChange={(sound) => setConfig({ ...config, alert: { ...alert, sound } })}
          />
          <CheckboxRow
            label="Vibrar"
            checked={alert.vibrate}
            onChange={(vibrate) => setConfig({ ...config, alert: { ...alert, vibrate } })}
          />
        </View>
      )}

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
              disabled={!ready}
              onPress={() => setEscrevendo(true)}
            />
          ) : (
            <PrimaryButton
              label={`Começar ${mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME}`}
              icon={ACTION_ICONS.comecar}
              disabled={!ready || categories.length === 0}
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
