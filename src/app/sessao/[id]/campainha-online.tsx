import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { CampainhaOnline } from '@/components/online/campainha-online';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { qseGameQuery } from '@/db/qse-repository';
import {
  impostorGames,
  matches,
  phraseGames,
  players as playersTable,
  qseGames,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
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
  const outroJogo = impostor
    ? 'Impostor'
    : sala && frase?.roomCode === sala.codigo && frase.state.hostId === sala.hostId
      ? 'Adivinhe a frase'
      : qse && qse.state.phase !== 'fim'
        ? 'Quem sou eu?'
        : top5
          ? 'Meu top 5'
          : null;

  const { tela, apertar, zerar } = useCampainhaOnline(
    sessionId,
    sala?.hostId ?? null,
    jogadores,
    !!sala && !outroJogo,
  );

  if (!sala || !tela) {
    return (
      <ThemedView style={styles.container}>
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
      <KeepAwake />
      <ScrollView contentContainerStyle={styles.content}>
        {semConexao && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            Sem conexão com a sala. Tentando de novo…
          </ThemedText>
        )}
        <CampainhaOnline tela={tela} apertar={apertar} semConexao={semConexao} />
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
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three, paddingBottom: Spacing.four },
});
