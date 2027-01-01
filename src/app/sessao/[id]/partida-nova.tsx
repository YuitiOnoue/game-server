import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { FodinhaConfigFields } from '@/components/fodinha-config-fields';
import { RolesSetup } from '@/components/funcoes-setup';
import { GamePicker } from '@/components/game-picker';
import { openImpostorGame } from '@/components/impostor/navigation';
import { ImpostorSetup } from '@/components/impostor/setup';
import { Top5Setup } from '@/components/meu-top-5-setup';
import { MostLikelySetup } from '@/components/most-likely-setup';
import { SecretOrderTheme } from '@/components/ordem-secreta/setup';
import { ForbiddenSetup } from '@/components/palavra-proibida-setup';
import { PrimaryButton } from '@/components/primary-button';
import { QseSetupFields, QseStartButton, useQseSetup } from '@/components/qse-setup';
import { useRoomAction } from '@/components/room-action';
import { RoomStatus } from '@/components/room-status';
import { RulesCard } from '@/components/rules-card';
import { SetupFooter, SetupScreen } from '@/components/setup-screen';
import { StopSetup } from '@/components/stop-setup';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { GAME_ICONS, presetIcon } from '@/constants/game-icons';
import { ACTION_ICONS } from '@/constants/icons';
import { fodinhaGameQuery, startFodinha } from '@/db/fodinha-repository';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import {
  activeMatchesQuery,
  applyMatchAction,
  MatchError,
  startMatch,
} from '@/db/matches-repository';
import { phraseGameQuery, startPhraseGame } from '@/db/phrase-game-repository';
import { activeMostLikely } from '@/db/quem-e-mais-provavel-repository';
import { activeSecretOrderQuery, startSecretOrderRound } from '@/db/ordem-secreta-repository';
import { createPreset, listPresets, updatePreset, hiddenGames } from '@/db/presets-repository';
import { qseGameQuery } from '@/db/qse-repository';
import {
  appSettings,
  fodinhaGames,
  impostorGames,
  matches,
  mostLikelyGames,
  phraseGames,
  players as playersTable,
  presets as presetsTable,
  qseGames,
  roleGames,
  secretOrderRounds,
} from '@/db/schema';
import { roleGameQuery } from '@/db/secret-roles-repository';
import {
  saveFreeMatch,
  saveLastGame,
  sessionByIdQuery,
  sessionPlayersQuery,
} from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { activeMatchLabel, continueLabel, findSameGame } from '@/domain/active-matches';
import { ADIVINHE_A_FRASE, MIN_PHRASE_PLAYERS } from '@/domain/adivinhe-a-frase';
import { MOST_LIKELY } from '@/domain/quem-e-mais-provavel';
import { isSecretPlace } from '@/domain/impostor';
import { gameSummary, guidedGameOf } from '@/domain/game-guides';
import { MIME_GAME_NAME } from '@/domain/palavra-proibida';
import { matchSetupErrorMessage, needsTeams } from '@/domain/match';
import {
  configFromForm,
  formError,
  formFromConfig,
  freeMatchForm,
  matchFormSnapshot,
  sameRules,
  type MatchForm,
} from '@/domain/match-form';
import { faltaNaSala, situacao } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { cleanSecretOrderTheme, SECRET_ORDER } from '@/domain/ordem-secreta';
import {
  CUSTOM,
  IMPOSTOR,
  FODINHA,
  QUEM_SOU_EU,
  FORBIDDEN_WORD,
  MIME_GAME,
  MY_TOP_5,
  MOST_LIKELY_GAME,
  PHRASE_GAME,
  SECRET_ORDER_GAME,
  SECRET_ROLES,
  STOP,
  gameOptions,
  DEFAULT_FODINHA_PRESET,
  DEFAULT_PRESET_CONFIG,
  FREE_MATCH_CONFIG,
  MAX_PRESET_NAME,
  impostorPresetForMode,
  presetNameErrorMessage,
} from '@/domain/preset';
import { rolesDealt } from '@/domain/secret-roles';
import { hasTurns } from '@/domain/turns';
import { useSessionRoom } from '@/hooks/use-session-room';
import { salaHost } from '@/utils/sala-host';

/** Nenhum jogo escolhido: na online, quando faltam jogadores para todos. */
const NONE = Number.MIN_SAFE_INTEGER;
const DEFAULT_RULES = formFromConfig(FREE_MATCH_CONFIG, 'list');

/** Jogos cuja configuração já começa com a explicação do jogo. */
const OWN_INTRO: ReadonlySet<number> = new Set([
  NONE,
  STOP,
  FORBIDDEN_WORD,
  SECRET_ROLES,
  MY_TOP_5,
  MOST_LIKELY_GAME,
  MIME_GAME,
]);

/**
 * Partida offline e Partida online (RF-10.14): escolher o jogo, configurar e começar (RF-01.3,
 * RF-03, RF-05). A offline tem também os presets de placar e a partida livre (RF-10.4).
 */
export default function NewMatchScreen() {
  const db = useDatabase();
  const { id, modo } = useLocalSearchParams<{ id: string; modo?: string }>();
  const sessionId = Number(id);
  const online = modo === 'online';
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  // Lidos só ao abrir: começar uma partida os troca, e a tela sai logo depois.
  const [{ lastGame, lastRules }] = useState(() => {
    const session = sessionByIdQuery(db, sessionId).get();
    return { lastGame: session?.lastGame, lastRules: freeMatchForm(session?.freeMatch) };
  });
  // Nenhum ainda: a escolha inicial sai das opções disponíveis, mais abaixo (RF-10.15).
  const [presetId, setPresetId] = useState<number>(NONE);
  // Ao salvar, consulte o preset novo antes de validar a seleção (RF-10.10).
  const presetList = useDbQuery(() => listPresets(db), [presetsTable], presetId);
  const activeMatches = useDbQuery(
    () => activeMatchesQuery(db, sessionId).all(),
    [matches],
    sessionId,
  );
  const activeFodinha = useDbQuery(
    () => fodinhaGameQuery(db, sessionId).get() ?? null,
    [fodinhaGames],
    sessionId,
  );
  const activeQse = useDbQuery(
    () => qseGameQuery(db, sessionId).get() ?? null,
    [qseGames],
    sessionId,
  );
  const qseSetup = useQseSetup(sessionId, { oneDevice: !online });
  const activeSecretOrder = useDbQuery(
    () => activeSecretOrderQuery(db, sessionId).get(),
    [secretOrderRounds],
    sessionId,
  );
  const [secretOrderTheme, setSecretOrderTheme] = useState('');
  const [secretOrderAllowSwap, setSecretOrderAllowSwap] = useState(false);
  const [secretOrderShuffleOrder, setSecretOrderShuffleOrder] = useState(false);
  const hidden = useDbQuery(() => hiddenGames(db), [appSettings]);
  const rolesActive = useDbQuery(
    () => {
      const state = roleGameQuery(db, sessionId).get()?.state;
      return state && rolesDealt(state) ? state : null;
    },
    [roleGames],
    sessionId,
  );
  const phraseRoom = useSessionRoom(sessionId);
  const activeOnlineSecretOrder =
    !!phraseRoom && activeSecretOrder?.state.online?.roomCode === phraseRoom.codigo;
  const phraseGame = useDbQuery(
    () => phraseGameQuery(db, sessionId).get(),
    [phraseGames],
    sessionId,
  );
  const continuePhrase =
    !!phraseRoom &&
    phraseGame?.roomCode === phraseRoom.codigo &&
    phraseGame.state.hostId === phraseRoom.hostId;
  // FRA-01.4: um jogo online por vez na sala, para cada convidado ver só um jogo.
  const activeImpostor = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get() ?? null,
    [impostorGames],
    sessionId,
  );
  const activeTop5 = activeMatches.find((match) => match.state.top5);
  const activeLikely = useDbQuery(
    () => activeMostLikely(db, sessionId),
    [mostLikelyGames],
    sessionId,
  );
  const likelyInRoom = !!phraseRoom && activeLikely?.state.roomCode === phraseRoom.codigo;
  // Palavra proibida ou Mímica: as duas usam a sala do mesmo jeito.
  const activeForbidden = activeMatches.find((match) => inRoom(match.state.proibida));
  const forbiddenOption = activeForbidden?.state.proibida?.config.mime ? MIME_GAME : FORBIDDEN_WORD;
  const activeStop = activeMatches.find((match) => inRoom(match.state.stop));
  const activeOnlineImpostor =
    activeImpostor && inRoom(activeImpostor.state.config) ? activeImpostor : null;
  const canStartPhrase =
    !activeOnlineImpostor &&
    !activeTop5 &&
    !activeForbidden &&
    !activeStop &&
    !!phraseRoom &&
    phraseRoom.conexao === 'conectada' &&
    players.length >= MIN_PHRASE_PLAYERS &&
    players.every(
      ({ id }) => id === phraseRoom.hostId || situacao(phraseRoom.lobby, id) === 'conectado',
    );
  const isPhraseGame = presetId === PHRASE_GAME;
  const options = gameOptions(
    online ? 'online' : 'offline',
    presetList,
    hidden,
    players.length,
    !!activeFodinha,
  ).map((option) =>
    // Com a partida em andamento, dá para continuar mesmo que alguém tenha saído da sessão.
    (option.value === PHRASE_GAME && continuePhrase) ||
    (option.value === MOST_LIKELY_GAME && activeLikely) ||
    (option.value === SECRET_ORDER_GAME && activeSecretOrder)
      ? { value: option.value, label: option.label }
      : option,
  );
  const [fodinha, setFodinha] = useState(DEFAULT_FODINHA_PRESET);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const lastDraw = useLastDraw(db, sessionId);
  const teams = (lastDraw?.teams ?? [])
    .map((team) => team.map((m) => m.playerId))
    .filter((team) => team.length > 0);
  const hasTeams = teams.length >= 2;

  const [gameName, setGameName] = useState('');
  const [form, setForm] = useState<MatchForm>(lastRules ?? DEFAULT_RULES);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);

  const choosePreset = (value: number) => {
    setPresetId(value);
    setRulesOpen(false);
    setError(null);
    setPresetNotice(null);
    const preset = presetList.find((p) => p.id === value);
    if (value === FODINHA || preset?.config.fodinha) {
      setFodinha(preset?.config.fodinha ?? DEFAULT_FODINHA_PRESET);
      return;
    }
    // Os outros jogos prontos guardam a própria configuração.
    if (value < CUSTOM) return;
    // Preset do Impostor (RF-10.9): a configuração vai para o ImpostorSetup.
    if (preset?.config.impostor) return;
    if (!preset) {
      // Voltar para Partida livre recomeça das regras da última (RF-10.16).
      setGameName('');
      setForm(lastRules ?? DEFAULT_RULES);
      return;
    }
    setGameName(preset.name);
    setForm(formFromConfig(preset.config.match, preset.config.order));
  };

  // RF-10.9: preset do Impostor escolhido (ex.: Local secreto, LOC-09).
  const impostorPreset = presetList.find((p) => p.id === presetId && p.config.impostor);
  const fodinhaPreset = presetList.find((p) => p.id === presetId && p.config.fodinha);
  const isQse = presetId === QUEM_SOU_EU;
  const isSecretOrder = presetId === SECRET_ORDER_GAME;
  const isFodinha = presetId === FODINHA || !!fodinhaPreset;
  const savedFodinha = fodinhaPreset?.config.fodinha;
  const fodinhaChanged =
    savedFodinha &&
    (savedFodinha.initialLives !== fodinha.initialLives || savedFodinha.mode !== fodinha.mode);
  const endValid = !formError(form);
  const config = configFromForm(form);
  const customRules = !sameRules(form, DEFAULT_RULES);
  const blockedByTeams = needsTeams(config) && !hasTeams;
  // Uma partida em andamento por jogo (RF-01.3): o mesmo jogo continua a que já existe.
  const sameGameMatch = findSameGame(activeMatches, gameName);

  const continueExisting = (matchId: number) =>
    router.replace({
      pathname: '/sessao/[id]/partida',
      params: { id: String(sessionId), matchId: String(matchId) },
    });

  /**
   * RF-10.10: guarda a configuração da Partida livre como um preset novo, com o nome
   * do jogo, e passa a partida a vir dele.
   */
  const saveAsPreset = () => {
    if (draftName === null) return;
    const result = createPreset(db, draftName, {
      ...DEFAULT_PRESET_CONFIG,
      match: config,
      order: form.order,
    });
    if (!result.ok) {
      setNameError(
        result.error === 'empty'
          ? 'Escreva o nome do jogo para salvar o preset.'
          : presetNameErrorMessage[result.error],
      );
      return;
    }
    setError(null);
    setDraftName(null);
    const name = draftName.trim().replace(/\s+/g, ' ');
    const minimum = config.table?.minPlayers ?? 1;
    if (players.length >= minimum) {
      setPresetId(result.id);
      setGameName(name);
    }
    setPresetNotice(`Preset "${name}" salvo. Ele fica em Presets, na aba Ferramentas.`);
  };

  // RF-10.11: preset de placar escolhido e mudado aqui pode receber as mudanças.
  const matchPreset = presetList.find(
    (p) => p.id === presetId && !p.config.impostor && !p.config.fodinha,
  );
  const original = matchPreset?.config;
  const originalSnapshot = useMemo(
    () =>
      original && JSON.stringify(matchFormSnapshot(formFromConfig(original.match, original.order))),
    [original],
  );
  const presetChanged =
    originalSnapshot !== undefined &&
    originalSnapshot !== JSON.stringify(matchFormSnapshot(form, config));

  const saveToPreset = () => {
    if (!matchPreset) return;
    updatePreset(db, matchPreset.id, matchPreset.name, {
      ...matchPreset.config,
      match: config,
      order: form.order,
    });
    setPresetNotice(`Preset "${matchPreset.name}" atualizado.`);
  };

  const rememberGame = () => saveLastGame(db, sessionId, presetId);

  const start = () => {
    try {
      const matchId = startMatch(
        db,
        sessionId,
        {
          config,
          players: players.map((p) => p.id),
          teams: needsTeams(config) ? teams : [],
        },
        { gameName, presetId: presetId === CUSTOM ? null : presetId },
      );
      rememberGame();
      if (presetId === CUSTOM) {
        saveFreeMatch(db, sessionId, { match: config, order: form.order });
      }
      // Ordem via sorteio (RF-03.4). Fica no desfazer, como os demais sorteios (RF-11.1).
      if (form.order === 'shuffle' && hasTurns(config.turnUnit)) {
        applyMatchAction(db, matchId, { type: 'shuffleOrder', random: Math.random });
      }
      router.replace({
        pathname: '/sessao/[id]/partida',
        params: { id: String(sessionId), matchId: String(matchId) },
      });
    } catch (e) {
      if (e instanceof MatchError) {
        setError(
          e.code === 'alreadyPlaying'
            ? `Já existe uma partida de ${activeMatchLabel(gameName)} em andamento nesta sessão.`
            : matchSetupErrorMessage[e.code],
        );
        return;
      }
      throw e;
    }
  };

  const openQse = () =>
    router.replace({
      pathname: '/sessao/[id]/quem-sou-eu',
      params: { id: String(sessionId) },
    });

  const openSecretOrder = () => {
    const current = salaHost.getSnapshot();
    const room = current.fase === 'aberta' && current.sessionId === sessionId ? current : null;
    if (
      online &&
      !activeSecretOrder &&
      (!room ||
        room.codigo !== phraseRoom?.codigo ||
        faltaNaSala(
          room,
          players.map(({ id }) => id),
        ))
    ) {
      return;
    }
    const roundId =
      activeSecretOrder?.id ??
      startSecretOrderRound(db, sessionId, secretOrderTheme, {
        allowSwap: secretOrderAllowSwap,
        shuffleOrder: secretOrderShuffleOrder,
        roomCode: online ? room?.codigo : undefined,
      });
    if (roundId === null) return;
    rememberGame();
    router.replace({
      pathname: '/sessao/[id]/ordem-secreta',
      params: { id, rodada: String(roundId) },
    });
  };

  const openPhraseGame = () => {
    const current = salaHost.getSnapshot();
    if (current.fase !== 'aberta' || current.sessionId !== sessionId) return;
    const saved = phraseGameQuery(db, sessionId).get();
    if (saved?.roomCode !== current.codigo || saved.state.hostId !== current.hostId) {
      const roster = sessionPlayersQuery(db, sessionId).all();
      if (
        activeOnlineImpostor ||
        activeTop5 ||
        activeForbidden ||
        activeStop ||
        current.conexao !== 'conectada' ||
        roster.some(
          ({ id }) => id !== current.hostId && situacao(current.lobby, id) !== 'conectado',
        )
      )
        return;
      if (
        !startPhraseGame(
          db,
          sessionId,
          current.codigo,
          roster.map(({ id, name }) => ({ id, name })),
          current.hostId,
        )
      )
        return;
      saveLastGame(db, sessionId, PHRASE_GAME);
    }
    router.replace({
      pathname: '/sessao/[id]/adivinhe-a-frase',
      params: { id: String(sessionId) },
    });
  };

  // RF-10.15 e RF-10.8: ao abrir, ou se a opção deixou de estar disponível, vale o último jogo da
  // sessão ou, sem ele, o primeiro que dá para jogar: na offline, a Partida livre. Na online pode
  // não haver nenhum, por falta de jogadores.
  const available = options.filter((o) => !o.disabledReason);
  const fallback = (available.find((o) => o.value === lastGame) ?? available[0])?.value ?? NONE;
  if (presetId !== fallback && !available.some((o) => o.value === presetId)) {
    choosePreset(fallback);
  }

  // FRA-01.4: um jogo online por vez na sala. O escolhido espera o que está em andamento.
  const isImpostor = presetId === IMPOSTOR || !!impostorPreset;
  const otherOnline = !online
    ? null
    : likelyInRoom && presetId !== MOST_LIKELY_GAME
      ? { name: MOST_LIKELY, open: () => openMostLikely(activeLikely!.id) }
      : activeOnlineSecretOrder && !isSecretOrder
        ? { name: SECRET_ORDER, open: openSecretOrder }
        : otherOnlineGame();

  function otherOnlineGame() {
    return activeOnlineImpostor && !isImpostor
      ? {
          name: 'Impostor',
          open: () =>
            router.replace({
              pathname: '/sessao/[id]/impostor-partida',
              params: { id: String(sessionId), gameId: String(activeOnlineImpostor.id) },
            }),
        }
      : continuePhrase && !isPhraseGame
        ? { name: ADIVINHE_A_FRASE, open: openPhraseGame }
        : activeTop5 && presetId !== MY_TOP_5
          ? { name: 'Meu top 5', open: () => continueExisting(activeTop5.id) }
          : activeForbidden && presetId !== forbiddenOption
            ? {
                name: activeMatchLabel(activeForbidden.gameName),
                open: () => continueExisting(activeForbidden.id),
              }
            : activeStop && presetId !== STOP
              ? { name: 'Stop', open: () => continueExisting(activeStop.id) }
              : // RF-07.8, PRO-06.8, MIM-05, STP-05.8: estes jogos cedem a sala ao Quem sou eu?.
                (presetId === SECRET_ROLES ||
                    presetId === FORBIDDEN_WORD ||
                    presetId === MIME_GAME ||
                    presetId === STOP ||
                    presetId === MOST_LIKELY_GAME ||
                    isSecretOrder) &&
                  inRoom(activeQse?.state) &&
                  activeQse?.state.phase !== 'fim'
                ? { name: 'Quem sou eu?', open: openQse }
                : null;
  }
  const startedElsewhere = (isQse && !!activeQse) || (presetId === SECRET_ROLES && !!rolesActive);

  /** Partida em andamento do jogo pronto escolhido: continua em vez de começar outra. */
  const running =
    presetId === STOP
      ? activeMatches.find((m) => m.state.stop)
      : presetId === FORBIDDEN_WORD
        ? activeMatches.find((m) => m.state.proibida && !m.state.proibida.config.mime)
        : presetId === MIME_GAME
          ? findSameGame(activeMatches, MIME_GAME_NAME)
          : presetId === MY_TOP_5
            ? activeTop5
            : undefined;
  const openMatch =
    (
      pathname:
        | '/sessao/[id]/stop'
        | '/sessao/[id]/palavra-proibida'
        | '/sessao/[id]/mimica'
        | '/sessao/[id]/meu-top-5',
    ) =>
    (matchId: number) => {
      rememberGame();
      router.replace({ pathname, params: { id: String(sessionId), matchId: String(matchId) } });
    };
  function openMostLikely(matchId: number) {
    saveLastGame(db, sessionId, MOST_LIKELY_GAME);
    router.replace({
      pathname: '/sessao/[id]/quem-e-mais-provavel',
      params: { id: String(sessionId), matchId: String(matchId) },
    });
  }
  const openRoles = () =>
    router.replace({ pathname: '/sessao/[id]/funcoes', params: { id: String(sessionId) } });

  // RF-14.16: cada tela só começa partidas do próprio modo. A do outro modo tem que acabar antes.
  const runningGame = running?.state.proibida ?? running?.state.stop;
  const otherMode =
    isSecretOrder && activeSecretOrder && activeOnlineSecretOrder !== online
      ? { name: SECRET_ORDER, open: openSecretOrder }
      : otherModeGame();

  function otherModeGame() {
    return isQse && activeQse && inRoom(activeQse.state) !== online
      ? { name: 'Quem sou eu?', open: openQse }
      : isImpostor && activeImpostor && inRoom(activeImpostor.state.config) !== online
        ? { name: 'Impostor', open: () => openImpostorGame(sessionId, activeImpostor.id) }
        : presetId === SECRET_ROLES && rolesActive && inRoom(rolesActive) !== online
          ? { name: 'Funções secretas', open: openRoles }
          : running &&
              // MIM-04.2: a do preset Mímica, que é da Partida offline.
              (presetId === MIME_GAME
                ? !runningGame
                : runningGame && inRoom(runningGame) !== online)
            ? { name: activeMatchLabel(running.gameName), open: () => continueExisting(running.id) }
            : null;
  }
  const roomAction = useRoomAction(sessionId, online);
  /** O botão é de continuar uma partida, que não depende de quem está na sala agora. */
  const continuing =
    (presetId === MOST_LIKELY_GAME && !!activeLikely) ||
    !!otherMode ||
    !!otherOnline ||
    !!running ||
    startedElsewhere ||
    (isPhraseGame && continuePhrase) ||
    (isSecretOrder && !!activeSecretOrder);

  // RF-14.17: os convidados veem o jogo escolhido enquanto esta tela estiver aberta, mesmo com a da
  // sala por cima. Dos presets do Impostor vai só o jogo, porque o nome pode dar pistas (RF-14.8),
  // menos no Local secreto, que tem descrição própria (LOC-09).
  const secretPlace =
    !!impostorPreset?.config.impostor && isSecretPlace(impostorPreset.config.impostor);
  const impostorGuide = secretPlace ? 'local-secreto' : 'impostor';
  const chosen = !online || continuing ? null : isImpostor ? impostorGuide : guidedGameOf(presetId);
  const roomCode = phraseRoom?.codigo;
  useEffect(() => {
    if (roomCode) salaHost.definirEscolhido(sessionId, chosen);
  }, [chosen, roomCode, sessionId]);
  useEffect(() => () => salaHost.definirEscolhido(sessionId, null), [sessionId]);

  /** Explicação curta do jogo escolhido, quando a configuração dele não começa por ela. */
  const intro = isPhraseGame
    ? gameSummary('adivinhe-a-frase')
    : isQse
      ? activeQse
        ? 'Já tem um Quem sou eu? em andamento nesta sessão.'
        : `${gameSummary('quem-sou-eu', !online)} O 1º lugar conta como vitória no ranking.`
      : isSecretOrder
        ? activeSecretOrder
          ? 'Já tem uma rodada de Ordem Secreta em andamento nesta sessão.'
          : gameSummary('ordem-secreta', !online)
        : isFodinha
          ? activeFodinha
            ? 'Já tem uma Fodinha em andamento nesta sessão.'
            : 'Anote vidas e apostas. O app soma as apostas, registra as rodadas e pode descontar vidas ao fechar cada uma. A mesa decide as outras regras. Sem placar nem ranking.'
          : impostorPreset
            ? `${secretPlace ? `${gameSummary('local-secreto', !online)} ` : ''}Este preset usa os pontos do Impostor. Os ajustes só valem nesta partida, a menos que você toque em “Salvar no preset”.`
            : presetId === IMPOSTOR
              ? `${gameSummary('impostor', !online)} O Impostor tem pontos próprios e não entra no ranking.`
              : null;
  /** Partida livre ou preset de placar. */
  const isMatch = !intro && !OWN_INTRO.has(presetId);

  return (
    <ThemedView style={styles.container}>
      <SetupScreen
        header={
          <>
            {online && <RoomStatus room={phraseRoom} playerIds={players.map((p) => p.id)} />}
            <GamePicker
              options={options.map((option) => {
                const preset = presetList.find((p) => p.id === option.value);
                return {
                  ...option,
                  icon: preset ? presetIcon(preset) : (GAME_ICONS[option.value] ?? 'cards-outline'),
                };
              })}
              value={presetId === NONE ? undefined : presetId}
              onChange={choosePreset}
            />
            {intro && <ThemedText>{intro}</ThemedText>}
            {isFodinha && !activeFodinha && (
              <Card>
                <FodinhaConfigFields value={fodinha} onChange={setFodinha} />
              </Card>
            )}
            {isMatch && (
              <Card>
                <FieldLabel>Nome do jogo (opcional)</FieldLabel>
                <TextField
                  value={gameName}
                  onChangeText={setGameName}
                  maxLength={MAX_PRESET_NAME}
                  accessibilityLabel="Nome do jogo (opcional)"
                />
                <ThemedText type="small" themeColor="textSecondary">
                  {config.table?.score === false
                    ? 'Sem placar, a partida fica fora do ranking.'
                    : 'Cada nome tem seu próprio ranking na sessão.'}
                </ThemedText>
              </Card>
            )}
          </>
        }
        footer={phraseRoom && continuing ? null : roomAction}>
        {presetId === NONE ? null : otherMode ? (
          <>
            <ThemedText themeColor="textSecondary">
              {`${otherMode.name} está em andamento na Partida ${online ? 'offline' : 'online'}. Encerre a partida para começar outra aqui.`}
            </ThemedText>
            <SetupFooter>
              <PrimaryButton
                label={continueLabel(otherMode.name)}
                icon="play-circle-outline"
                onPress={otherMode.open}
              />
            </SetupFooter>
          </>
        ) : otherOnline && !startedElsewhere ? (
          <>
            <ThemedText themeColor="textSecondary">
              {`${otherOnline.name} está em andamento na sala. Encerre a partida para começar outro jogo.`}
            </ThemedText>
            <SetupFooter>
              <PrimaryButton
                label={continueLabel(otherOnline.name)}
                icon="play-circle-outline"
                onPress={otherOnline.open}
              />
            </SetupFooter>
          </>
        ) : running ? (
          <>
            <ThemedText themeColor="textSecondary">
              {`Já tem uma partida de ${running.gameName} em andamento nesta sessão.`}
            </ThemedText>
            <SetupFooter>
              <PrimaryButton
                label={continueLabel(running.gameName)}
                icon="play-circle-outline"
                onPress={() => continueExisting(running.id)}
              />
            </SetupFooter>
          </>
        ) : presetId === STOP ? (
          <StopSetup
            sessionId={sessionId}
            oneDevice={!online}
            onStarted={openMatch('/sessao/[id]/stop')}
          />
        ) : presetId === FORBIDDEN_WORD ? (
          <ForbiddenSetup
            sessionId={sessionId}
            oneDevice={!online}
            onStarted={openMatch('/sessao/[id]/palavra-proibida')}
          />
        ) : presetId === MIME_GAME ? (
          <ForbiddenSetup
            mime
            sessionId={sessionId}
            oneDevice={false}
            onStarted={openMatch('/sessao/[id]/mimica')}
          />
        ) : presetId === MY_TOP_5 ? (
          <Top5Setup sessionId={sessionId} onStarted={openMatch('/sessao/[id]/meu-top-5')} />
        ) : presetId === MOST_LIKELY_GAME ? (
          <MostLikelySetup sessionId={sessionId} onStarted={openMostLikely} />
        ) : presetId === SECRET_ROLES ? (
          rolesActive ? (
            <SetupFooter>
              <PrimaryButton
                label="Continuar Funções secretas"
                icon="play-circle-outline"
                onPress={openRoles}
              />
            </SetupFooter>
          ) : (
            <RolesSetup
              sessionId={sessionId}
              oneDevice={!online}
              onStarted={() => {
                rememberGame();
                openRoles();
              }}
            />
          )
        ) : isPhraseGame ? (
          <>
            {phraseRoom && !continuePhrase && !canStartPhrase && (
              <ThemedText themeColor="textSecondary">
                São necessários pelo menos três jogadores, todos conectados à sala.
              </ThemedText>
            )}
            <SetupFooter>
              <PrimaryButton
                label={continuePhrase ? 'Continuar Adivinhe a frase' : 'Começar Adivinhe a frase'}
                icon="play-circle-outline"
                disabled={!continuePhrase && !canStartPhrase}
                onPress={openPhraseGame}
              />
            </SetupFooter>
          </>
        ) : isQse ? (
          activeQse ? (
            <SetupFooter>
              <PrimaryButton
                label="Continuar Quem sou eu?"
                icon="play-circle-outline"
                onPress={openQse}
              />
            </SetupFooter>
          ) : (
            <>
              {/* QSE-01: as mesmas opções do "Jogar de novo". */}
              <QseSetupFields setup={qseSetup} />
              <SetupFooter>
                <QseStartButton
                  setup={qseSetup}
                  onStarted={() => {
                    rememberGame();
                    openQse();
                  }}
                />
              </SetupFooter>
            </>
          )
        ) : isSecretOrder ? (
          <>
            {!activeSecretOrder && (
              <SecretOrderTheme
                value={secretOrderTheme}
                onChange={setSecretOrderTheme}
                allowSwap={secretOrderAllowSwap}
                onAllowSwapChange={setSecretOrderAllowSwap}
                shuffleOrder={secretOrderShuffleOrder}
                onShuffleOrderChange={online ? setSecretOrderShuffleOrder : undefined}
              />
            )}
            <SetupFooter>
              <PrimaryButton
                label={activeSecretOrder ? 'Continuar Ordem Secreta' : 'Começar Ordem Secreta'}
                icon={ACTION_ICONS.comecar}
                disabled={
                  !activeSecretOrder &&
                  (!cleanSecretOrderTheme(secretOrderTheme) ||
                    !!options.find((option) => option.value === SECRET_ORDER_GAME)?.disabledReason)
                }
                onPress={openSecretOrder}
              />
            </SetupFooter>
          </>
        ) : isFodinha ? (
          <>
            {presetNotice && <ThemedText accessibilityRole="alert">{presetNotice}</ThemedText>}
            {fodinhaPreset && fodinhaChanged && !activeFodinha && (
              <PrimaryButton
                label="Salvar no preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                onPress={() => {
                  updatePreset(db, fodinhaPreset.id, fodinhaPreset.name, {
                    ...fodinhaPreset.config,
                    fodinha,
                  });
                  setPresetNotice(`Preset "${fodinhaPreset.name}" atualizado.`);
                }}
              />
            )}
            <SetupFooter>
              <PrimaryButton
                label={
                  activeFodinha
                    ? 'Continuar Fodinha'
                    : 'Começar ' + (fodinhaPreset?.name ?? 'Fodinha')
                }
                icon="play-circle-outline"
                onPress={() => {
                  startFodinha(db, sessionId, fodinha.initialLives, fodinha.mode);
                  rememberGame();
                  router.replace({
                    pathname: '/sessao/[id]/fodinha',
                    params: { id: String(sessionId) },
                  });
                }}
              />
            </SetupFooter>
          </>
        ) : isImpostor ? (
          <>
            {/* IMP-01.8: configura e começa o Impostor aqui mesmo; RF-10.9 preenche com o preset. */}
            {impostorPreset?.config.impostor ? (
              <ImpostorSetup
                key={`preset-${impostorPreset.id}-${online ? 'online' : 'offline'}`}
                sessionId={sessionId}
                oneDevice={!online}
                preset={impostorPresetForMode(impostorPreset, online ? 'online' : 'offline')}
                startLabel={`Começar ${impostorPreset.name}`}
                onSaveToPreset={(impostor) => {
                  updatePreset(db, impostorPreset.id, impostorPreset.name, {
                    ...impostorPreset.config,
                    impostor,
                  });
                  setPresetNotice(`Preset "${impostorPreset.name}" atualizado.`);
                }}
                notice={presetNotice}
                onStart={rememberGame}
              />
            ) : (
              <ImpostorSetup
                key="impostor"
                sessionId={sessionId}
                oneDevice={!online}
                onStart={rememberGame}
              />
            )}
          </>
        ) : (
          <>
            <RulesCard
              value={form}
              onChange={setForm}
              open={rulesOpen}
              onOpenChange={setRulesOpen}
              tableEditor={
                matchPreset?.config.match.table?.components.length ? 'components' : 'none'
              }
              {...(presetId === CUSTOM
                ? {
                    note:
                      customRules && lastRules && sameRules(form, lastRules)
                        ? 'Iguais às da última Partida livre.'
                        : undefined,
                    onReset: customRules ? () => setForm(DEFAULT_RULES) : undefined,
                  }
                : {
                    hint: 'Os ajustes só valem nesta partida, a menos que você toque em “Salvar no preset”.',
                  })}
            />

            {/* RF-03.7: atalho para sortear os times sem perder a configuração. */}
            {players.length < (config.table?.minPlayers ?? 1) && config.table?.minPlayers && (
              <ThemedText themeColor="danger">
                Precisa de {config.table.minPlayers} jogadores.
              </ThemedText>
            )}
            {blockedByTeams && (
              <>
                <ThemedText themeColor="danger">{matchSetupErrorMessage.needsTeams}</ThemedText>
                {players.length >= 2 && (
                  <PrimaryButton
                    label="Sortear times"
                    icon="shuffle-variant"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/sessao/[id]/sortear',
                        params: { id: String(sessionId), voltar: 'partida' },
                      })
                    }
                  />
                )}
              </>
            )}
            {error && <ThemedText themeColor="danger">{error}</ThemedText>}
            {presetNotice && (
              <ThemedText themeColor="textSecondary" accessibilityRole="alert">
                {presetNotice}
              </ThemedText>
            )}
            {/* RF-10.11: só aparece se a configuração mudou em relação ao preset. */}
            {presetChanged && (
              <PrimaryButton
                label="Salvar no preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                disabled={!endValid}
                onPress={saveToPreset}
              />
            )}

            {/* RF-10.10: salvar a Partida livre como preset antes de começar. */}
            {presetId === CUSTOM && (
              <PrimaryButton
                label="Salvar como preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                disabled={!endValid}
                onPress={() => {
                  setNameError(null);
                  setDraftName(gameName);
                }}
              />
            )}

            {sameGameMatch ? (
              <>
                <ThemedText themeColor="textSecondary">
                  {`Já tem uma partida de ${activeMatchLabel(gameName)} em andamento. Encerre-a para começar outra, ou mude o nome do jogo.`}
                </ThemedText>
                <SetupFooter>
                  <PrimaryButton
                    label={continueLabel(sameGameMatch.gameName)}
                    icon="play-circle-outline"
                    onPress={() => continueExisting(sameGameMatch.id)}
                  />
                </SetupFooter>
              </>
            ) : (
              <SetupFooter>
                <PrimaryButton
                  label="Começar partida"
                  icon="play-circle-outline"
                  disabled={
                    blockedByTeams || !endValid || players.length < (config.table?.minPlayers ?? 1)
                  }
                  onPress={start}
                />
              </SetupFooter>
            )}
          </>
        )}
      </SetupScreen>
      <ConfirmDialog
        visible={draftName !== null}
        title="Salvar como preset"
        confirmLabel="Criar preset"
        onConfirm={saveAsPreset}
        onCancel={() => setDraftName(null)}>
        <FieldLabel>Nome do preset</FieldLabel>
        <TextField
          accessibilityLabel="Nome do preset"
          value={draftName ?? ''}
          invalid={!!nameError}
          maxLength={MAX_PRESET_NAME}
          onChangeText={(text) => {
            setNameError(null);
            setDraftName(text);
          }}
        />
        {nameError && (
          <ThemedText themeColor="danger" accessibilityRole="alert">
            {nameError}
          </ThemedText>
        )}
      </ConfirmDialog>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
