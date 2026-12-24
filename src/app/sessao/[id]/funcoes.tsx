import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { GameHeader } from '@/components/game-header';
import { IconButton } from '@/components/icon-button';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { ListRow } from '@/components/list-row';
import { PassPhoneName } from '@/components/pass-phone';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard } from '@/components/secret-card';
import { SegmentedControl } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { players as playersTable, roleGames, roleLists } from '@/db/schema';
import {
  deleteRoleList,
  endRoles,
  markRoleSeen,
  roleGameQuery,
  roleListsQuery,
  saveRoleList,
  showAllRoles,
  startRoles,
} from '@/db/secret-roles-repository';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  cleanRolesConfig,
  EMPTY_ROLES_CONFIG,
  MAX_ROLE_NAME_LENGTH,
  MAX_ROLES,
  nextToSee,
  restCount,
  rolesDealt,
  rolesErrorMessage,
  validateRoleNames,
  validateRoles,
  type RoleCount,
  type RolesConfig,
  type RolesState,
} from '@/domain/secret-roles';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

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
        <Configurar sessionId={sessionId} saved={state?.config ?? EMPTY_ROLES_CONFIG} />
      ) : dealt.revealed ? (
        <Todas sessionId={sessionId} state={dealt} colors={colors} />
      ) : (
        <Distribuir sessionId={sessionId} state={dealt} colors={colors} />
      )}
    </ThemedView>
  );
}

const sameConfig = (a: RolesConfig, b: RolesConfig) =>
  JSON.stringify(cleanRolesConfig(a)) === JSON.stringify(cleanRolesConfig(b));

/** RF-07.1 e RF-07.4: funções, quantidades e listas salvas. */
function Configurar({ sessionId, saved }: { sessionId: number; saved: RolesConfig }) {
  const db = useDatabase();
  const theme = useTheme();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const lists = useDbQuery(() => roleListsQuery(db).all(), [roleLists]);
  const [config, setConfig] = useState(saved);
  const [erro, setErro] = useState<string>();
  const [nomeLista, setNomeLista] = useState<string | null>(null);
  const [excluir, setExcluir] = useState(false);

  // A lista marcada é a que está na tela; mudar uma função desmarca.
  const lista = lists.find((l) => sameConfig(l.config, config));
  const sobra = restCount(config, players.length);

  const mudar = (next: RolesConfig) => {
    setErro(undefined);
    setConfig(next);
  };
  const mudarFuncao = (index: number, change: Partial<RoleCount>) =>
    mudar({
      ...config,
      roles: config.roles.map((role, i) => (i === index ? { ...role, ...change } : role)),
    });
  const distribuir = () => {
    const problema = validateRoles(config, players.length) ?? startRoles(db, sessionId, config);
    if (problema) setErro(rolesErrorMessage[problema]);
  };
  const pedirNome = () => {
    const problema = validateRoleNames(config);
    if (problema) setErro(rolesErrorMessage[problema]);
    else setNomeLista('');
  };

  return (
    <KeyboardAvoidingScreen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText>
          Diga quantos jogadores recebem cada função. O app sorteia, e cada um vê só a sua.
        </ThemedText>

        {lists.length > 0 && (
          <SegmentedControl<number>
            label="Listas salvas"
            accessibilityLabel="Listas salvas"
            wrap
            options={lists.map((l) => ({ value: l.id, label: l.name }))}
            value={lista?.id}
            onChange={(listId) => {
              const escolhida = lists.find((l) => l.id === listId);
              if (escolhida) mudar(escolhida.config);
            }}
          />
        )}

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <FieldLabel>Funções</FieldLabel>
          {config.roles.map((role, i) => (
            <View key={i} style={styles.funcao}>
              <TextField
                accessibilityLabel={`Função ${i + 1}`}
                placeholder="Ex.: Lobisomem"
                value={role.name}
                onChangeText={(name) => mudarFuncao(i, { name })}
                autoCapitalize="words"
                maxLength={MAX_ROLE_NAME_LENGTH}
              />
              <View style={styles.quantidade}>
                <Stepper
                  label={`jogadores com a função ${i + 1}`}
                  value={role.count}
                  min={1}
                  max={Math.max(role.count, players.length)}
                  onChange={(count) => mudarFuncao(i, { count })}
                />
                {config.roles.length > 1 && (
                  <IconButton
                    icon="✕"
                    accessibilityLabel={`Tirar função ${i + 1}`}
                    onPress={() =>
                      mudar({ ...config, roles: config.roles.filter((_, j) => j !== i) })
                    }
                  />
                )}
              </View>
            </View>
          ))}
          <PrimaryButton
            label="Adicionar função"
            icon={ACTION_ICONS.criar}
            variant="secondary"
            size="medium"
            disabled={config.roles.length >= MAX_ROLES}
            onPress={() => mudar({ ...config, roles: [...config.roles, { name: '', count: 1 }] })}
          />
        </View>

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <FieldLabel>Função do resto</FieldLabel>
          <TextField
            accessibilityLabel="Função do resto"
            placeholder="Ex.: Aldeão"
            value={config.rest}
            onChangeText={(rest) => mudar({ ...config, rest })}
            autoCapitalize="words"
            maxLength={MAX_ROLE_NAME_LENGTH}
          />
          <ThemedText type="small" themeColor={sobra < 0 ? 'danger' : 'textSecondary'}>
            {sobra < 0
              ? `Há ${-sobra} a mais que os ${players.length} jogadores.`
              : sobra === 0
                ? 'Todos os jogadores já têm uma função acima.'
                : sobra === 1
                  ? '1 jogador fica com ela.'
                  : `${sobra} jogadores ficam com ela.`}
          </ThemedText>
        </View>

        {lista ? (
          <PrimaryButton
            label="Excluir lista"
            icon={ACTION_ICONS.excluir}
            variant="danger"
            size="medium"
            onPress={() => setExcluir(true)}
          />
        ) : (
          <PrimaryButton
            label="Salvar lista"
            icon={ACTION_ICONS.salvar}
            variant="secondary"
            size="medium"
            onPress={pedirNome}
          />
        )}
      </ScrollView>
      <ScreenFooter>
        {erro && (
          <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
            {erro}
          </ThemedText>
        )}
        <PrimaryButton label="Distribuir" icon={ACTION_ICONS.comecar} onPress={distribuir} />
      </ScreenFooter>

      <ConfirmDialog
        visible={nomeLista !== null}
        title="Salvar lista?"
        message="Ela aparece em todas as sessões. Um nome que já existe atualiza a lista dele."
        confirmLabel="Salvar"
        confirmDisabled={!nomeLista?.trim()}
        onConfirm={() => {
          if (nomeLista?.trim()) saveRoleList(db, nomeLista, config);
          setNomeLista(null);
        }}
        onCancel={() => setNomeLista(null)}>
        <TextField
          accessibilityLabel="Nome da lista"
          placeholder="Ex.: Lobisomem"
          value={nomeLista ?? ''}
          onChangeText={setNomeLista}
          autoCapitalize="words"
          maxLength={MAX_ROLE_NAME_LENGTH}
        />
      </ConfirmDialog>
      <ConfirmDialog
        visible={excluir}
        title="Excluir lista?"
        message={`A lista "${lista?.name ?? ''}" sai de todas as sessões.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={() => {
          if (lista) deleteRoleList(db, lista.id);
          setExcluir(false);
        }}
        onCancel={() => setExcluir(false)}
      />
    </KeyboardAvoidingScreen>
  );
}

type FaseProps = { sessionId: number; state: RolesState; colors: PlayerColorMap };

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
  funcao: { gap: Spacing.two },
  quantidade: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
