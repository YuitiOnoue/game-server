import { Stack } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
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
import { players as playersTable } from '@/db/schema';
import { getOnlineBuzzerAlert, setOnlineBuzzerAlert } from '@/db/settings-repository';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import type { TimerAlert } from '@/domain/timer';
import { useCampainhaOnline } from '@/hooks/use-campainha-online';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import type { EstadoSalaHost } from '@/utils/sala-host';

/** Campainha no celular de todos, vista pelo host (RF-19): ele aperta, vê a ordem e zera. Template T2. */
export function CampainhaHost({
  sessionId,
  sala,
  seletor,
}: {
  sessionId: number;
  sala: Extract<EstadoSalaHost, { fase: 'aberta' }>;
  seletor: ReactNode;
}) {
  const db = useDatabase();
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

  const { tela, apertar, zerar } = useCampainhaOnline(sessionId, sala.hostId, jogadores);

  // RF-19.7: escolha salva neste aparelho; só a vibração é a mesma da Campainha offline.
  const [alerta, setAlerta] = useState(() => getOnlineBuzzerAlert(db));
  const [configurando, setConfigurando] = useState(false);
  const mudarAlerta = (opcao: keyof TimerAlert, ligada: boolean) => {
    setOnlineBuzzerAlert(db, opcao, ligada);
    setAlerta((atual) => ({ ...atual, [opcao]: ligada }));
  };

  if (!tela) return null;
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
              edge="right"
              icon={ACTION_ICONS.configurar}
              accessibilityLabel="Configurar campainha"
              onPress={() => setConfigurando(true)}
            />
          ),
        }}
      />
      <KeepAwake />
      <ScrollView contentContainerStyle={styles.content}>
        {seletor}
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
