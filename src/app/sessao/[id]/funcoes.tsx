import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { RolesSetup } from '@/components/funcoes-setup';
import { GameHeader } from '@/components/game-header';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { KeepAwake } from '@/components/keep-awake';
import { ListRow } from '@/components/list-row';
import { PassPhoneName } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { RoleCard, RoleRow } from '@/components/role-card';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretScreen } from '@/components/secret-screen';
import { SetupScreen } from '@/components/setup-screen';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { roleGames } from '@/db/schema';
import { endRoles, markRoleSeen, roleGameQuery, showAllRoles } from '@/db/secret-roles-repository';
import { useDbQuery } from '@/db/use-db-query';
import { nextToSee, pendingRoles, rolesDealt, type RolesState } from '@/domain/secret-roles';
import { useFuncoesSala } from '@/hooks/use-funcoes-online';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useShortScreen } from '@/hooks/use-short-screen';

type FaseProps = { sessionId: number; state: RolesState; colors: PlayerColorMap };

/** Funções secretas (docs/requisitos/funcionalidades/funcoes-secretas.md): criar, distribuir e ver. */
export default function FuncoesScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const state = useDbQuery(
    () => roleGameQuery(db, sessionId).get()?.state ?? null,
    [roleGames],
    sessionId,
  );
  // "Distribuir de novo" mantém a Partida offline ou online (RF-14.16).
  const oneDevice = !state || !!state.oneDevice;
  const roomAction = useRoomAction(sessionId, !oneDevice);
  const dealt = state && rolesDealt(state) ? state : null;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Funções secretas' }} />
      {/* A tela fica ligada durante a distribuição (RNF-07). */}
      {dealt && <KeepAwake />}
      {!dealt ? (
        <SetupScreen footer={roomAction}>
          <RolesSetup sessionId={sessionId} oneDevice={oneDevice} />
        </SetupScreen>
      ) : dealt.revealed ? (
        <Todas sessionId={sessionId} state={dealt} colors={colors} />
      ) : (
        <Distribuir sessionId={sessionId} state={dealt} colors={colors} />
      )}
    </ThemedView>
  );
}

/**
 * RF-07.3 e RF-07.5: passe o celular, segure para ver e deslize para passar. Depois que todos
 * viram, quem esqueceu vê de novo. Com a sala, quem tem aparelho vê nele, e este celular só passa
 * por quem não tem (RF-07.8).
 */
function Distribuir({ sessionId, state, colors }: FaseProps) {
  const db = useDatabase();
  const sala = useFuncoesSala(sessionId, !!state.oneDevice);
  const [deNovo, setDeNovo] = useState<number | null>(null);
  /** "Mostrar neste celular": o host não espera mais os aparelhos. */
  const [aqui, setAqui] = useState(false);
  const [dialogo, setDialogo] = useState<'mostrar' | 'encerrar' | null>(null);

  const vinculados = sala?.vinculados ?? [];
  const faltam = pendingRoles(state);
  const proximo =
    faltam.find((p) => p.id === sala?.hostId) ?? nextToSee(state, aqui ? [] : vinculados);
  const esperando = !proximo && faltam.length > 0;
  const jogador =
    proximo ?? (esperando ? null : state.players.find((p) => p.id === deNovo)) ?? null;
  const ultimo = proximo !== null && faltam.length === 1;

  return (
    <>
      {(proximo || !jogador) && <GameHeader onEnd={() => setDialogo('encerrar')} />}
      {esperando && (
        <RemoteWait
          title="Cada um vê a função no próprio celular"
          progress={`${state.seen} de ${state.players.length} já viram`}
          waitingFor={faltam.map((p) => ({ name: p.name, color: colors[p.id] }))}
          onUseThisPhone={() => setAqui(true)}
        />
      )}
      {jogador && (
        <VerFuncao
          key={jogador.id}
          player={{
            name: jogador.name,
            own: jogador.id === sala?.hostId,
            fallback: vinculados.includes(jogador.id),
            color: colors[jogador.id],
            note: proximo
              ? `${state.seen + 1} de ${state.players.length}`
              : 'Só essa pessoa pode ver a função dela.',
          }}
          role={jogador.role}
          swipeLabel={
            !proximo
              ? 'Deslize para voltar'
              : ultimo
                ? 'Deslize para começar'
                : 'Deslize para passar'
          }
          onConfirm={() => {
            setDeNovo(null);
            if (proximo) markRoleSeen(db, sessionId, proximo.id);
          }}
          onCancel={proximo ? undefined : () => setDeNovo(null)}
        />
      )}
      {!esperando && !jogador && (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <ThemedText type="subtitle" accessibilityRole="header">
              Todos já viram
            </ThemedText>
            <ThemedText>
              {sala?.conectados.length
                ? 'Podem jogar! Quem esqueceu vê de novo no próprio celular, ou toca no nome se não tiver um.'
                : 'Podem jogar! Quem esqueceu a função toca no próprio nome.'}
            </ThemedText>
            {state.players.map((p) => {
              const noProprio = sala?.conectados.includes(p.id) ?? false;
              return (
                <ListRow
                  key={p.id}
                  title={p.name}
                  detail={noProprio ? 'Vê no próprio celular' : 'Ver de novo'}
                  disabled={noProprio}
                  onPress={() => setDeNovo(p.id)}
                />
              );
            })}
          </ScrollView>
          <ScreenFooter>
            <PrimaryButton
              label="Mostrar todas"
              icon="eye-outline"
              onPress={() => setDialogo('mostrar')}
            />
          </ScreenFooter>
        </>
      )}
      <ConfirmDialog
        visible={dialogo === 'mostrar'}
        title="Mostrar todas as funções?"
        message={
          sala?.conectados.length
            ? 'As funções de todos aparecem aqui e nos celulares da sala. Use no fim do jogo.'
            : 'As funções de todos aparecem na tela. Use no fim do jogo.'
        }
        confirmLabel="Mostrar"
        tone="warning"
        onConfirm={() => showAllRoles(db, sessionId)}
        onCancel={() => setDialogo(null)}
      />
      <ConfirmDialog
        visible={dialogo === 'encerrar'}
        title="Encerrar a distribuição?"
        message="As funções sorteadas se perdem. A lista de funções continua para a próxima."
        confirmLabel="Encerrar"
        tone="danger"
        onConfirm={() => endRoles(db, sessionId)}
        onCancel={() => setDialogo(null)}
      />
    </>
  );
}

/** A função de um jogador: segurar mostra, soltar ou minimizar esconde, deslizar confirma. */
function VerFuncao({
  player,
  role,
  swipeLabel,
  onConfirm,
  onCancel,
}: {
  player: ComponentProps<typeof PassPhoneName>;
  role: string;
  swipeLabel: string;
  onConfirm: () => void;
  /** Só ao ver de novo (RF-07.5). */
  onCancel?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  const { low } = useShortScreen();
  return (
    <SecretScreen
      // Sem a confirmação de entrega, segurar o cartão mostra que o celular já chegou.
      who={(compact) => <PassPhoneName {...player} viewing={seen} compact={compact} />}
      footer={
        <View style={[styles.rodape, low && styles.rodapeDeitado]}>
          <View style={low && styles.metade}>
            <SwipeToReveal
              label={swipeLabel}
              actionLabel="Confirmar"
              hint="Arraste até o fim depois de ver a sua função"
              disabled={!seen}
              onReveal={onConfirm}
            />
          </View>
          {onCancel && (
            <View style={low && styles.metade}>
              <PrimaryButton
                label="Cancelar"
                icon={ACTION_ICONS.cancelar}
                variant="secondary"
                size="medium"
                onPress={onCancel}
              />
            </View>
          )}
        </View>
      }>
      <RoleCard
        role={role}
        visible={visible}
        alreadySeen={onCancel !== undefined}
        onChange={(next) => {
          setVisible(next);
          if (next) setSeen(true);
        }}
      />
    </SecretScreen>
  );
}

/** RF-07.6: as funções de todos, no fim do jogo. */
function Todas({ sessionId, state, colors }: FaseProps) {
  const db = useDatabase();
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Funções de todos
        </ThemedText>
        {state.players.map((p) => (
          <RoleRow key={p.id} name={p.name} role={p.role} color={colors[p.id]} />
        ))}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Voltar ao menu"
          icon={ACTION_ICONS.voltarAoMenu}
          variant="secondary"
          size="medium"
          onPress={() => {
            endRoles(db, sessionId);
            router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });
          }}
        />
        <PrimaryButton
          label="Distribuir de novo"
          icon={ACTION_ICONS.repetir}
          onPress={() => endRoles(db, sessionId)}
        />
      </ScreenFooter>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three },
  rodape: { gap: Spacing.two },
  rodapeDeitado: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  metade: { flex: 1 },
});
