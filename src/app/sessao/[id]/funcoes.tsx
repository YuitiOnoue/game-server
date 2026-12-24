import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { RolesSetup } from '@/components/funcoes-setup';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { ListRow } from '@/components/list-row';
import { PassPhoneName } from '@/components/pass-phone';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard } from '@/components/secret-card';
import { SetupScreen } from '@/components/setup-screen';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { roleGames } from '@/db/schema';
import { endRoles, markRoleSeen, roleGameQuery, showAllRoles } from '@/db/secret-roles-repository';
import { useDbQuery } from '@/db/use-db-query';
import { nextToSee, rolesDealt, type RolesState } from '@/domain/secret-roles';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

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
  const dealt = state && rolesDealt(state) ? state : null;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Funções secretas' }} />
      {/* A tela fica ligada durante a distribuição (RNF-07). */}
      {dealt && <KeepAwake />}
      {!dealt ? (
        <SetupScreen>
          <RolesSetup sessionId={sessionId} />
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
 * viram, quem esqueceu vê de novo.
 */
function Distribuir({ sessionId, state, colors }: FaseProps) {
  const db = useDatabase();
  const [deNovo, setDeNovo] = useState<number | null>(null);
  const [dialogo, setDialogo] = useState<'mostrar' | 'encerrar' | null>(null);

  const proximo = nextToSee(state);
  const jogador = proximo ?? state.players.find((p) => p.id === deNovo) ?? null;
  const ultimo = proximo !== null && state.seen === state.players.length - 1;

  return (
    <>
      {(proximo || !jogador) && <GameHeader onEnd={() => setDialogo('encerrar')} />}
      <ScrollView contentContainerStyle={[styles.content, jogador && styles.centro]}>
        {jogador ? (
          <VerFuncao
            key={jogador.id}
            name={jogador.name}
            role={jogador.role}
            color={colors[jogador.id]}
            note={
              proximo
                ? `${state.seen + 1} de ${state.players.length}`
                : 'Só essa pessoa pode ver a função dela.'
            }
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
          />
        ) : (
          <>
            <ThemedText type="subtitle" accessibilityRole="header">
              Todos já viram
            </ThemedText>
            <ThemedText>Podem jogar! Quem esqueceu a função toca no próprio nome.</ThemedText>
            {state.players.map((p) => (
              <ListRow
                key={p.id}
                title={p.name}
                detail="Ver de novo"
                onPress={() => setDeNovo(p.id)}
              />
            ))}
          </>
        )}
      </ScrollView>
      {!proximo && (
        <ScreenFooter>
          {jogador ? (
            <PrimaryButton
              label="Cancelar"
              icon={ACTION_ICONS.cancelar}
              variant="secondary"
              onPress={() => setDeNovo(null)}
            />
          ) : (
            <PrimaryButton
              label="Mostrar todas"
              icon="eye-outline"
              onPress={() => setDialogo('mostrar')}
            />
          )}
        </ScreenFooter>
      )}
      <ConfirmDialog
        visible={dialogo === 'mostrar'}
        title="Mostrar todas as funções?"
        message="As funções de todos aparecem na tela. Use no fim do jogo."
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
  name,
  role,
  color,
  note,
  swipeLabel,
  onConfirm,
}: {
  name: string;
  role: string;
  color?: string;
  note: string;
  swipeLabel: string;
  onConfirm: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  return (
    <>
      <PassPhoneName name={name} color={color} note={note} />
      <SecretCard
        visible={visible}
        onChange={(next) => {
          setVisible(next);
          if (next) setSeen(true);
        }}
        prompt="Segure para ver a sua função"
        note="Ela some quando você solta. Só você olha."
        visibleLabel={`Sua função: ${role}`}>
        <ThemedText themeColor="textSecondary">Sua função é</ThemedText>
        <ThemedText type="title" style={styles.textoCentro}>
          {role}
        </ThemedText>
      </SecretCard>
      <SwipeToReveal
        label={swipeLabel}
        actionLabel="Confirmar"
        hint="Arraste até o fim depois de ver a sua função"
        disabled={!seen}
        onReveal={onConfirm}
      />
    </>
  );
}

/** RF-07.6: as funções de todos, no fim do jogo. */
function Todas({ sessionId, state, colors }: FaseProps) {
  const db = useDatabase();
  const theme = useTheme();
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Funções de todos
        </ThemedText>
        {state.players.map((p) => (
          <View
            key={p.id}
            style={[styles.linha, { borderBottomColor: theme.border }]}
            accessibilityLabel={`${p.name}: ${p.role}`}>
            <PlayerColorMark color={colors[p.id]} />
            <ThemedText style={styles.encolhe}>{p.name}</ThemedText>
            <ThemedText type="smallBold" style={styles.papel}>
              {p.role}
            </ThemedText>
          </View>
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
  centro: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  textoCentro: { textAlign: 'center' },
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.three },
  encolhe: { flexShrink: 1 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  papel: { flex: 1, textAlign: 'right' },
});
