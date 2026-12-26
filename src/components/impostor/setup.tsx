import { router } from 'expo-router';
import { useState } from 'react';

import { usePlayerColors } from '@/hooks/use-player-colors';
import { useWordCategories } from '@/components/category-picker';
import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupFooter } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import {
  ImpostorError,
  impostorErrorMessage,
  loadImpostorConfig,
  remainingWordsQuery,
  saveImpostorConfig,
  saveNextImpostorConfig,
  startImpostorGameFromBank,
  startImpostorGameFromDictionary,
} from '@/db/impostor-repository';
import { dictionaryWordCount } from '@/db/dictionary-repository';
import {
  dictionaryDraws,
  dictionaryWords,
  impostorWords,
  players as playersTable,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { availableCategory } from '@/domain/dictionary';
import {
  configErrorMessage,
  maxImpostorsFor,
  MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE,
  normalizeConfig,
  normalizePresetImpostorConfig,
  participantsOf,
  validateConfig,
  type ImpostorConfig,
  type ImpostorPresetConfig,
} from '@/domain/impostor';

import { ImpostorConfigFields } from './config-fields';
import { openImpostorGame } from './navigation';

/** Mesma configuração, sem contar o mestre nem o modo (offline ou online). */
const sameSettings = (a: ImpostorConfig, b: ImpostorConfig) =>
  JSON.stringify(normalizePresetImpostorConfig(a)) ===
  JSON.stringify(normalizePresetImpostorConfig(b));

/**
 * Configuração do Impostor (IMP-01) dentro da Partida offline ou online (IMP-01.8), com o botão que começa
 * a partida. Vem preenchida com a última usada (IMP-01.9), ou com a de um preset do Impostor
 * (RF-10.9), que vale só para esta partida e não troca a última usada.
 */
export function ImpostorSetup({
  sessionId,
  preset,
  repeat,
  startLabel = 'Começar Impostor',
  onSaveToPreset,
  notice,
  oneDevice,
  onStart,
}: {
  sessionId: number;
  /** Partida offline: fica só neste celular, mesmo com a sala aberta (RF-14.16). */
  oneDevice: boolean;
  preset?: ImpostorPresetConfig;
  /** IMP-01.13: configuração da partida que acabou, no "Jogar de novo". */
  repeat?: ImpostorConfig;
  startLabel?: string;
  /** RF-10.11: "Salvar no preset", que só aparece se a configuração mudou. */
  onSaveToPreset?: (config: ImpostorPresetConfig) => void;
  /** Aviso depois de salvar no preset. */
  notice?: string | null;
  /** Ao tocar em começar, com a configuração já salva. */
  onStart?: () => void;
}) {
  const db = useDatabase();
  const colors = usePlayerColors(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerIds = players.map((p) => p.id);
  const fromPreset = (saved: ImpostorConfig) =>
    preset ? normalizeConfig({ ...saved, ...preset }, playerIds) : saved;
  const [config, setConfig] = useState<ImpostorConfig>(() =>
    repeat ? normalizeConfig(repeat, playerIds) : fromPreset(loadImpostorConfig(db, sessionId)),
  );
  // Repetir uma partida que veio de um preset também não troca a última usada (IMP-01.9).
  const [repeatsPreset] = useState(
    () => !!repeat && !sameSettings(repeat, loadImpostorConfig(db, sessionId)),
  );
  // RF-10.11: compara com o preset como ele chega à tela (sem contar o mestre).
  const presetChanged = !!preset && !sameSettings(config, fromPreset(config));
  const update = (patch: Partial<ImpostorConfig>) => setConfig((c) => ({ ...c, ...patch }));

  const participants = participantsOf(playerIds, config).length;
  const max = maxImpostorsFor(config, participants);
  const requireHint = config.impostorGetsHint;
  const categories = useWordCategories({ requireHint });
  const category = availableCategory(config.dictionaryCategory, categories);
  const error = validateConfig(config, playerIds);
  const remaining = useDbQuery(
    () => remainingWordsQuery(db, sessionId).get()?.count ?? 0,
    [impostorWords],
    sessionId,
  );
  const [startError, setStartError] = useState<string | null>(null);
  const dictionaryCount = useDbQuery(
    () => dictionaryWordCount(db, sessionId, { category, requireHint }),
    [dictionaryWords, dictionaryDraws],
    `${sessionId}|${category ?? ''}|${requireHint}`,
  );

  // IMP-01.8: por que o botão está apagado, ou por que a partida não começou.
  const blocked = error
    ? configErrorMessage[error]
    : config.wordSource === 'dictionary' && categories.length === 0
      ? 'O dicionário não tem palavras para sortear.'
      : null;
  const reason = blocked ?? startError;

  const offline = oneDevice ? { offline: '1' } : {};
  const proceed = () => {
    const chosen: ImpostorConfig = {
      ...config,
      dictionaryCategory: category,
      oneDevice: oneDevice || undefined,
    };
    if (preset || repeatsPreset) saveNextImpostorConfig(db, sessionId, chosen);
    else saveImpostorConfig(db, sessionId, chosen);
    onStart?.();
    const params = { id: String(sessionId) };
    const openGame = (gameId: number) => openImpostorGame(sessionId, gameId);
    if (config.wordSource === 'dictionary') {
      try {
        openGame(startImpostorGameFromDictionary(db, sessionId).gameId);
      } catch (e) {
        if (e instanceof ImpostorError) {
          setStartError(impostorErrorMessage(e.code));
          return;
        }
        throw e;
      }
      return;
    }
    if (config.wordSource === 'master') {
      router.push({ pathname: '/sessao/[id]/impostor-palavra', params });
      return;
    }
    // IMP-03.7: sem palavras no banco, primeiro todos escrevem.
    if (remaining === 0) {
      router.push({
        pathname: '/sessao/[id]/impostor-palavras',
        params: { ...params, ...offline, iniciar: '1' },
      });
      return;
    }
    try {
      openGame(startImpostorGameFromBank(db, sessionId));
    } catch (e) {
      if (e instanceof ImpostorError) {
        setStartError(impostorErrorMessage(e.code));
        return;
      }
      throw e;
    }
  };

  return (
    <>
      <ImpostorConfigFields
        config={config}
        onChange={update}
        categories={categories}
        maxImpostors={max}
        singleImpostorNote={
          config.length === 'single'
            ? `Com ${MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE} ou mais jogadores, dá para ter 2.`
            : undefined
        }
        master={
          <SegmentedControl
            options={players.map((p) => ({
              value: p.id,
              label: p.name,
              markerColor: colors[p.id],
            }))}
            value={config.masterId ?? undefined}
            onChange={(masterId) => update({ masterId })}
            accessibilityLabel="Mestre"
            wrap
          />
        }
        dictionaryNote={
          <ThemedText type="small" themeColor="textSecondary">
            {dictionaryCount.remaining === 0
              ? dictionaryCount.total === 1
                ? 'A única palavra já saiu. O sorteio vai recomeçar.'
                : `As ${dictionaryCount.total} palavras já saíram. O sorteio vai recomeçar.`
              : `${dictionaryCount.remaining === 1 ? 'Resta' : 'Restam'} ${dictionaryCount.remaining} de ${dictionaryCount.total} nesta sessão.`}
          </ThemedText>
        }
        players={
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Em segredo, cada um escreve uma palavra e uma dica. Quem escreveu a palavra sorteada
              não será o impostor.{' '}
              {remaining > 0
                ? `Há ${remaining} ${remaining === 1 ? 'palavra guardada' : 'palavras guardadas'} na sessão.`
                : 'Antes da partida, o celular passa por todos para escreverem as palavras.'}
            </ThemedText>
            {/* IMP-03.6: mais palavras para o banco da sessão. */}
            {remaining > 0 && (
              <PrimaryButton
                icon="text-box-plus-outline"
                label="Nova rodada de palavras"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/sessao/[id]/impostor-palavras',
                    params: { id: String(sessionId), ...offline },
                  })
                }
              />
            )}
          </>
        }
      />

      {notice && (
        <ThemedText themeColor="textSecondary" accessibilityRole="alert">
          {notice}
        </ThemedText>
      )}
      {presetChanged && onSaveToPreset && (
        <PrimaryButton
          label="Salvar no preset"
          icon={ACTION_ICONS.salvar}
          variant="secondary"
          onPress={() => onSaveToPreset(normalizePresetImpostorConfig(config))}
        />
      )}

      <SetupFooter>
        <>
          {reason && (
            <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
              {reason}
            </ThemedText>
          )}
          <PrimaryButton
            label={startLabel}
            icon="incognito"
            disabled={!!blocked}
            onPress={proceed}
          />
        </>
      </SetupFooter>
    </>
  );
}
