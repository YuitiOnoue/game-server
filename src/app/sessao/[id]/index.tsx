import {
  router,
  Stack,
  useIsFocused,
  useLocalSearchParams,
  useNavigation,
  usePreventRemove,
} from 'expo-router';
import { useEffect, useId, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { KeepAwake } from '@/components/keep-awake';
import { LastDrawCard } from '@/components/last-draw-card';
import { GameButton } from '@/components/game-button';
import { OnlineLegend, onlineMarkProps } from '@/components/online-mark';
import { MenuCard, MenuCardGrid } from '@/components/menu-card';
import { PlayerList } from '@/components/player-pawns';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { SessionMenuTabs, type SessionMenuTab } from '@/components/session-menu-tabs';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  archiveSession,
  markSessionOpened,
  sessionByIdQuery,
  sessionPlayersQuery,
} from '@/db/sessions-repository';
import { fodinhaGameQuery } from '@/db/fodinha-repository';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { roleGameQuery } from '@/db/secret-roles-repository';
import {
  fodinhaGames,
  impostorGames,
  matches,
  mostLikelyGames,
  players as playersTable,
  qseGames,
  roleGames,
  secretOrderRounds,
  sessions,
} from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { continueLabel } from '@/domain/active-matches';
import { activeMostLikely } from '@/db/quem-e-mais-provavel-repository';
import { MIN_TEAMS } from '@/domain/teams';
import type { MatchMode } from '@/domain/preset';
import { rolesDealt } from '@/domain/secret-roles';
import { useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

type Dialog = 'archive' | 'leave' | null;

/** Legenda do ícone das ferramentas que também funcionam online (RF-01.13). */
const ONLINE_TOOL = 'Também funciona online, com a sala aberta';
const ONLINE_TOOL_NOW = 'Sala aberta: aparece no celular de todos';

/** Menu principal da sessão (docs/requisitos/geral.md §8). */
export default function SessionMenuScreen() {
  const onlineLegendId = useId();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [tab, setTab] = useState<SessionMenuTab>('jogar');

  const sessionRows = useDbQuery(
    () => sessionByIdQuery(db, sessionId).all(),
    [sessions],
    sessionId,
  );
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const slots = usePlayerColorSlots(sessionId);
  const activeMatches = useDbQuery(
    () => activeMatchesQuery(db, sessionId).all(),
    [matches],
    sessionId,
  );
  const activeLikely = useDbQuery(
    () => activeMostLikely(db, sessionId),
    [mostLikelyGames],
    sessionId,
  );
  const activeImpostor = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get() ?? null,
    [impostorGames],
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
  const activeSecretOrder = useDbQuery(
    () => activeSecretOrderQuery(db, sessionId).get(),
    [secretOrderRounds],
    sessionId,
  );
  const rolesActive = useDbQuery(
    () => rolesDealt(roleGameQuery(db, sessionId).get()?.state),
    [roleGames],
    sessionId,
  );
  const session = sessionRows[0];
  const sala = useSalaHost();
  const salaAberta = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala : null;
  // Mudou um jogador com a sala aberta: as telas dos convidados acompanham (RF-14.4).
  useEffect(
    () =>
      salaHost.definirJogadores(
        sessionId,
        players.map((p) => ({ id: p.id, name: p.name, cor: slots[p.id] })),
      ),
    [sessionId, players, slots, salaAberta?.sessionId],
  );
  // Com um jogo na sala, as ferramentas ficam só neste celular (FRA-01.4).
  const { sala: salaFerramenta } = useSalaFerramenta(sessionId);
  const onlineTool = salaFerramenta && !salaFerramenta.ocupada ? ONLINE_TOOL_NOW : ONLINE_TOOL;
  const lastDraw = useLastDraw(db, sessionId);

  // RF-01.14: o menu não tem seta no topo; o voltar do Android (ou do navegador) pergunta
  // "Sair da sessão?". Só vale com o menu em foco: "Trocar sessão" limpa a pilha com o
  // menu fora de foco e segue direto. A saída confirmada, o "Sair da sessão" e o
  // encerramento rodam depois que a trava sai, senão a própria saída cairia na trava.
  const navigation = useNavigation();
  type LeaveAction = Parameters<typeof navigation.dispatch>[0];
  const isFocused = useIsFocused();
  const pendingLeave = useRef<LeaveAction | null>(null);
  const [exit, setExit] = useState<LeaveAction | 'archive' | 'home' | null>(null);
  usePreventRemove(isFocused && session?.status === 'open' && exit === null, ({ data }) => {
    pendingLeave.current = data.action;
    setDialog('leave');
  });
  useEffect(() => {
    if (exit === null) return;
    if (exit === 'home') {
      // "Sair da sessão" (RF-01.14): a sessão continua aberta.
      router.dismissAll();
    } else if (exit === 'archive') {
      router.dismissAll();
      // Mostra o resumo da sessão ao encerrar (RF-01.8).
      router.push({ pathname: '/arquivadas/[id]', params: { id: String(sessionId) } });
    } else {
      navigation.dispatch(exit);
    }
  }, [exit, navigation, sessionId]);

  // Abrir a sessão a torna a sessão ativa (RF-01.11).
  useEffect(() => {
    if (Number.isFinite(sessionId)) markSessionOpened(db, sessionId);
  }, [db, sessionId]);

  if (!session) {
    return <NotFound message="Sessão não encontrada." title="Sessão" />;
  }

  // Sessões encerradas só podem ser consultadas (RF-01.5).
  if (session.status === 'archived') {
    return (
      <ThemedView style={[styles.center, styles.archived]}>
        <Stack.Screen options={{ title: session.name }} />
        <ThemedText type="subtitle">Sessão encerrada</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.textCenter}>
          Esta sessão está arquivada e só pode ser consultada.
        </ThemedText>
        <PrimaryButton
          icon="archive-outline"
          label="Ver sessão arquivada"
          onPress={() =>
            router.replace({ pathname: '/arquivadas/[id]', params: { id: String(sessionId) } })
          }
        />
      </ThemedView>
    );
  }

  const goTo = (
    pathname:
      | '/sessao/[id]/jogadores'
      | '/sessao/[id]/sortear'
      | '/sessao/[id]/personagens'
      | '/sessao/[id]/funcoes'
      | '/sessao/[id]/dados'
      | '/sessao/[id]/roleta'
      | '/sessao/[id]/timer'
      | '/sessao/[id]/contadores'
      | '/sessao/[id]/dedos'
      | '/sessao/[id]/campainha'
      | '/sessao/[id]/palavras'
      | '/sessao/[id]/fodinha'
      | '/sessao/[id]/quem-sou-eu'
      | '/sessao/[id]/partidas'
      | '/sessao/[id]/sala',
  ) => router.push({ pathname, params: { id: String(sessionId) } });

  const newMatch = (modo: MatchMode) =>
    router.push({
      pathname: '/sessao/[id]/partida-nova',
      params: { id: String(sessionId), modo },
    });

  const archive = () => {
    setDialog(null);
    // Sessão encerrada fecha a sala online dela (RF-14.10).
    archiveSession(db, sessionId);
    salaHost.fecharDaSessao(sessionId);
    setExit('archive');
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{ title: session.name, headerBackVisible: false, headerLeft: () => null }}
      />
      {/* Tela ligada enquanto a sessão está aberta (RNF-07). */}
      <KeepAwake />
      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'jogar' && (
          <>
            {/* Com sorteio, os jogadores aparecem no time (RF-02.9), com o resultado de jogo fora do app (RF-02.10). */}
            {lastDraw ? (
              <LastDrawCard
                sessionId={sessionId}
                draw={lastDraw}
                players={players}
                slots={slots}
                hasActiveMatch={activeMatches.length > 0}
              />
            ) : (
              <Card>
                <PlayerList players={players.map((p) => ({ ...p, slot: slots[p.id] }))} />
              </Card>
            )}

            <View style={styles.menu}>
              {activeLikely && (
                <PrimaryButton
                  label="Continuar Quem é mais provável?"
                  icon="play-circle-outline"
                  onPress={() =>
                    router.push({
                      pathname: '/sessao/[id]/quem-e-mais-provavel',
                      params: { id: String(sessionId), matchId: String(activeLikely.id) },
                    })
                  }
                />
              )}
              {/* Partidas em andamento (RF-01.3): várias ao mesmo tempo, uma por jogo. */}
              {activeMatches.map((match) => (
                <PrimaryButton
                  key={match.id}
                  label={continueLabel(match.gameName)}
                  icon="play-circle-outline"
                  onPress={() =>
                    router.push({
                      pathname: match.state.proibida
                        ? match.state.proibida.config.mime
                          ? '/sessao/[id]/mimica'
                          : '/sessao/[id]/palavra-proibida'
                        : match.state.top5
                          ? '/sessao/[id]/meu-top-5'
                          : '/sessao/[id]/partida',
                      params: { id: String(sessionId), matchId: String(match.id) },
                    })
                  }
                />
              ))}
              {/* O Impostor começa pela Partida offline ou online (IMP-01.8); a partida em andamento continua daqui. */}
              {activeImpostor && (
                <PrimaryButton
                  label="Continuar Impostor"
                  icon="incognito"
                  onPress={() =>
                    router.push({
                      pathname: '/sessao/[id]/impostor-partida',
                      params: { id: String(sessionId), gameId: String(activeImpostor.id) },
                    })
                  }
                />
              )}
              {/* A Fodinha também começa pela Partida offline (FOD-01.3). */}
              {activeFodinha && (
                <PrimaryButton
                  label="Continuar Fodinha"
                  icon="cards-outline"
                  onPress={() => goTo('/sessao/[id]/fodinha')}
                />
              )}
              {/* O Quem sou eu? também começa pela Partida offline ou online (QSE-01.1). */}
              {activeQse && (
                <PrimaryButton
                  label="Continuar Quem sou eu?"
                  icon="account-question-outline"
                  onPress={() => goTo('/sessao/[id]/quem-sou-eu')}
                />
              )}
              {activeSecretOrder && (
                <PrimaryButton
                  label="Continuar Ordem Secreta"
                  icon={ACTION_ICONS.comecar}
                  onPress={() =>
                    router.push({
                      pathname: '/sessao/[id]/ordem-secreta',
                      params: { id: String(sessionId), rodada: String(activeSecretOrder.id) },
                    })
                  }
                />
              )}
              {/* RF-07.5: a distribuição em andamento continua daqui. */}
              {rolesActive && (
                <PrimaryButton
                  label="Continuar Funções secretas"
                  icon="card-account-details-outline"
                  onPress={() => goTo('/sessao/[id]/funcoes')}
                />
              )}
              {/* RF-10.14: todos os jogos começam por uma das duas. */}
              <View style={styles.hand}>
                <MenuCard
                  variant="primary"
                  tilt={-3}
                  label="Partida offline"
                  detail="Um celular para todos"
                  icon={ACTION_ICONS.partidaOffline}
                  onPress={() => newMatch('offline')}
                />
                <MenuCard
                  variant="primary"
                  tilt={3}
                  label="Partida online"
                  detail="Cada um no próprio celular"
                  icon={ACTION_ICONS.salaOnline}
                  onPress={() => newMatch('online')}
                />
              </View>
              {/* RF-02.6, RF-10.13: com poucos jogadores, aparece desabilitado, com o motivo. */}
              <GameButton
                label="Sortear times"
                variant="secondary"
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                icon="shuffle-variant"
                minPlayers={MIN_TEAMS}
                playerCount={players.length}
                onPress={() => goTo('/sessao/[id]/sortear')}
              />
              {/* RF-16: separado do sorteio de times; vale também com 1 jogador. */}
              <PrimaryButton
                label="Sortear personagens"
                variant="secondary"
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                icon="drama-masks"
                onPress={() => goTo('/sessao/[id]/personagens')}
              />
              <OnlineLegend id={onlineLegendId} text={onlineTool} />
            </View>
          </>
        )}

        {/* Utilitários (RF-06, RF-06.3, RF-04.8, RF-12.1, RF-13.1, RF-08.8) e histórico (RF-06.11). */}
        {tab === 'ferramentas' && (
          <View style={styles.menu}>
            <MenuCardGrid>
              <MenuCard
                label="Dados e moeda"
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                icon={UTILITY_ICONS.dados}
                onPress={() => goTo('/sessao/[id]/dados')}
              />
              <MenuCard
                label="Roleta"
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                icon={UTILITY_ICONS.roleta}
                onPress={() => goTo('/sessao/[id]/roleta')}
              />
              <MenuCard
                label="Timer"
                icon={UTILITY_ICONS.timer}
                onPress={() => goTo('/sessao/[id]/timer')}
              />
              <MenuCard
                label="Contadores"
                icon={UTILITY_ICONS.contadores}
                onPress={() => goTo('/sessao/[id]/contadores')}
              />
              <MenuCard
                label="Dedos na tela"
                icon={UTILITY_ICONS.dedos}
                onPress={() => goTo('/sessao/[id]/dedos')}
              />
              <MenuCard
                label="Campainha"
                icon={UTILITY_ICONS.campainha}
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                onPress={() => goTo('/sessao/[id]/campainha')}
              />
              <MenuCard
                label="Palavras"
                icon={UTILITY_ICONS.palavras}
                online
                {...onlineMarkProps(onlineLegendId, onlineTool)}
                onPress={() => goTo('/sessao/[id]/palavras')}
              />
            </MenuCardGrid>
            <OnlineLegend id={onlineLegendId} text={onlineTool} />
            {/* Listas que valem para todas as sessões (RF-01.13, RF-10, RF-08.1). */}
            <View style={styles.sectionLabel}>
              <FieldLabel>Listas do app</FieldLabel>
            </View>
            <MenuCardGrid>
              <MenuCard
                label="Presets"
                icon="bookmark-multiple-outline"
                onPress={() => router.push('/presets')}
              />
              <MenuCard
                label="Dicionário"
                icon="book-open-variant"
                onPress={() => router.push('/dicionario')}
              />
            </MenuCardGrid>
          </View>
        )}

        {tab === 'sessao' && (
          <View style={styles.menu}>
            <MenuCardGrid maxColumns={2}>
              <MenuCard
                label="Jogadores"
                icon="account-group"
                onPress={() => goTo('/sessao/[id]/jogadores')}
              />
              {/* Quem já jogou, em todas as sessões (RF-18.4). */}
              <MenuCard
                label="Perfis"
                icon="card-account-details-outline"
                onPress={() => router.push('/perfis')}
              />
              {/* Modo online (RF-14.2): com a sala aberta, o código aparece no botão. */}
              <MenuCard
                label={salaAberta ? `Sala online (${salaAberta.codigo})` : 'Sala online'}
                icon={ACTION_ICONS.salaOnline}
                onPress={() => goTo('/sessao/[id]/sala')}
              />
              <MenuCard
                label="Histórico de partidas"
                icon="trophy-outline"
                onPress={() => goTo('/sessao/[id]/partidas')}
              />
            </MenuCardGrid>
            <PrimaryButton
              label="Trocar sessão"
              icon="swap-horizontal"
              variant="secondary"
              onPress={() => router.push('/sessoes')}
            />
            <PrimaryButton
              label="Sair da sessão"
              icon="exit-to-app"
              variant="secondary"
              onPress={() => setExit('home')}
            />
            <PrimaryButton
              label="Encerrar sessão"
              icon="archive-arrow-down-outline"
              variant="danger"
              onPress={() => setDialog('archive')}
            />
          </View>
        )}
      </ScrollView>

      {/* Menu em abas: Jogar, Ferramentas e Sessão (RF-01.13). */}
      <SessionMenuTabs value={tab} onChange={setTab} />

      <ConfirmDialog
        visible={dialog === 'archive'}
        title="Encerrar sessão?"
        tone="danger"
        message="A sessão ficará arquivada só para consulta. Não dá para reabrir."
        confirmLabel="Encerrar"
        onConfirm={archive}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'leave'}
        title="Sair da sessão?"
        message="A sessão fica salva para você retomar depois."
        confirmLabel="Sair"
        onConfirm={() => {
          setDialog(null);
          const action = pendingLeave.current;
          pendingLeave.current = null;
          if (action) setExit(action);
        }}
        onCancel={() => {
          pendingLeave.current = null;
          setDialog(null);
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archived: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  textCenter: {
    textAlign: 'center',
  },
  content: {
    ...ScreenContent,
    gap: Spacing.four,
    paddingBottom: Spacing.four,
  },
  menu: {
    gap: Spacing.three,
  },
  // As duas cartas inclinadas, como abertas na mão; a folga é para os cantos girados.
  hand: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  sectionLabel: {
    marginTop: Spacing.two,
  },
});
