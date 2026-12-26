import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { CampainhaConfig } from '@/components/online/campainha-config';
import { CampainhaOnline } from '@/components/online/campainha-online';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { roleGameQuery } from '@/db/secret-roles-repository';
import {
  impostorGames,
  matches,
  phraseGames,
  players as playersTable,
  qseGames,
  roleGames,
  secretOrderRounds,
} from '@/db/schema';
import { getOnlineBuzzerAlert, setOnlineBuzzerAlert } from '@/db/settings-repository';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { inRoom } from '@/domain/online/one-device';
import { SECRET_ORDER } from '@/domain/ordem-secreta';
import { rolesDealt } from '@/domain/secret-roles';
import type { TimerAlert } from '@/domain/timer';
import { useCampainhaOnline } from '@/hooks/use-campainha-online';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';

/** Campainha online no host (RF-19): ele também aperta, vê a ordem e zera. Template T2. */
export default function CampainhaOnlineScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const estadoSala = useSalaHost();
  const sala =
    estadoSala.fase === 'aberta' && estadoSala.sessionId === sessionId ? estadoSala : null;
  const slots = usePlayerColorSlots(sessionId);
  const rows = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const jogadores = useMemo(
    () => rows.map((p) => ({ id: p.id, name: p.name, cor: slots[p.id] })),
    [rows, slots],
  );

  // FRA-01.4: um jogo online por vez, para cada convidado ver só um.
  const frase = useDbQuery(() => phraseGameQuery(db, sessionId).get(), [phraseGames], sessionId);
  const impostor = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get(),
    [impostorGames],
    sessionId,
  );
  const qse = useDbQuery(() => qseGameQuery(db, sessionId).get(), [qseGames], sessionId);
  const top5 = useDbQuery(() => activeTop5(db, sessionId), [matches], sessionId);
  const proibida = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .find((row) => inRoom(row.state.proibida))?.gameName,
    [matches],
    sessionId,
  );
  const stop = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .some((row) => inRoom(row.state.stop)),
    [matches],
    sessionId,
  );
  const funcoes = useDbQuery(
    () => {
      const state = roleGameQuery(db, sessionId).get()?.state;
      return rolesDealt(state) && inRoom(state);
    },
    [roleGames],
    sessionId,
  );
  const ordem = useDbQuery(
    () => activeSecretOrderQuery(db, sessionId).get()?.state.online,
    [secretOrderRounds],
    sessionId,
  );
  const outroJogo = inRoom(impostor?.state.config)
    ? 'Impostor'
    : sala && frase?.roomCode === sala.codigo && frase.state.hostId === sala.hostId
      ? 'Adivinhe a frase'
      : qse && inRoom(qse.state) && qse.state.phase !== 'fim'
        ? 'Quem sou eu?'
        : top5
          ? 'Meu top 5'
          : proibida
            ? proibida
            : stop
              ? 'Stop'
              : funcoes
                ? 'Funções secretas'
                : sala && ordem?.roomCode === sala.codigo
                  ? SECRET_ORDER
                  : null;

  const { tela, apertar, zerar } = useCampainhaOnline(
    sessionId,
    sala?.hostId ?? null,
    jogadores,
    !!sala && !outroJogo,
  );

  // RF-19.7: escolha salva neste aparelho; só a vibração é a mesma da Campainha offline.
  const [alerta, setAlerta] = useState(() => getOnlineBuzzerAlert(db));
  const [configurando, setConfigurando] = useState(false);
  const mudarAlerta = (opcao: keyof TimerAlert, ligada: boolean) => {
    setOnlineBuzzerAlert(db, opcao, ligada);
    setAlerta((atual) => ({ ...atual, [opcao]: ligada }));
  };

  // Sem a campainha na tela, não há o que configurar.
  const semConfigurar = <Stack.Screen options={{ headerRight: undefined }} />;
  if (configurando && (!sala || !tela || outroJogo)) setConfigurando(false);

  if (!sala || !tela) {
    return (
      <ThemedView style={styles.container}>
        {semConfigurar}
        <ScrollView contentContainerStyle={styles.content}>
          <Notice text="A campainha online precisa da sala aberta." />
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            label="Sala online"
            icon={ACTION_ICONS.salaOnline}
            onPress={() => router.push({ pathname: '/sessao/[id]/sala', params: { id } })}
          />
        </ScreenFooter>
      </ThemedView>
    );
  }

  if (outroJogo) {
    return (
      <ThemedView style={styles.container}>
        {semConfigurar}
        <ScrollView contentContainerStyle={styles.content}>
          <Notice
            text={`${outroJogo} está em andamento na sala. Encerre a partida para usar a campainha.`}
          />
        </ScrollView>
      </ThemedView>
    );
  }

  const conectados = sala.lobby.conectados.filter(
    (aparelho) => sala.lobby.ligacoes[aparelho] !== undefined,
  ).length;
  const semConexao = sala.conexao !== 'conectada';
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderIconButton
              icon={ACTION_ICONS.configurar}
              accessibilityLabel="Configurar campainha"
              onPress={() => setConfigurando(true)}
            />
          ),
        }}
      />
      <KeepAwake />
      <ScrollView contentContainerStyle={styles.content}>
        {semConexao && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            Sem conexão com a sala. Tentando de novo…
          </ThemedText>
        )}
        <CampainhaOnline tela={tela} alerta={alerta} apertar={apertar} semConexao={semConexao} />
        <Notice
          text={
            conectados === 0
              ? 'Nenhum convidado conectado. Mostre o QR code da Sala online.'
              : conectados === 1
                ? '1 convidado conectado.'
                : `${conectados} convidados conectados.`
          }
        />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Zerar"
          icon={ACTION_ICONS.zerar}
          variant="warning"
          disabled={tela.ordem.length === 0}
          onPress={zerar}
        />
      </ScreenFooter>
      <CampainhaConfig
        visible={configurando}
        alerta={alerta}
        mudar={mudarAlerta}
        fechar={() => setConfigurando(false)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three, paddingBottom: Spacing.four },
});
