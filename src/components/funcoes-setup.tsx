import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { IconButton } from '@/components/icon-button';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupFooter } from '@/components/setup-screen';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { players as playersTable, roleLists } from '@/db/schema';
import {
  deleteRoleList,
  roleGameQuery,
  roleListsQuery,
  saveRoleList,
  startRoles,
} from '@/db/secret-roles-repository';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { gameSummary } from '@/domain/game-guides';
import {
  cleanRolesConfig,
  EMPTY_ROLES_CONFIG,
  MAX_ROLE_NAME_LENGTH,
  MAX_ROLES,
  restCount,
  rolesErrorMessage,
  validateRoleNames,
  validateRoles,
  type RoleCount,
  type RolesConfig,
} from '@/domain/secret-roles';
import { useTheme } from '@/hooks/use-theme';

const sameConfig = (a: RolesConfig, b: RolesConfig) =>
  JSON.stringify(cleanRolesConfig(a)) === JSON.stringify(cleanRolesConfig(b));

/** RF-07.1 e RF-07.4: funções, quantidades e listas salvas. */
export function RolesSetup({
  sessionId,
  oneDevice,
  onStarted,
}: {
  sessionId: number;
  /** Partida offline: fica só neste celular, mesmo com a sala aberta (RF-14.16). */
  oneDevice: boolean;
  onStarted?: () => void;
}) {
  const db = useDatabase();
  const theme = useTheme();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const lists = useDbQuery(() => roleListsQuery(db).all(), [roleLists]);
  const [config, setConfig] = useState(
    () => roleGameQuery(db, sessionId).get()?.state.config ?? EMPTY_ROLES_CONFIG,
  );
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
    const problema =
      validateRoles(config, players.length) ?? startRoles(db, sessionId, config, oneDevice);
    if (problema) setErro(rolesErrorMessage[problema]);
    else onStarted?.();
  };
  const pedirNome = () => {
    const problema = validateRoleNames(config);
    if (problema) setErro(rolesErrorMessage[problema]);
    else setNomeLista('');
  };

  return (
    <>
      <ThemedText>{gameSummary('funcoes-secretas', oneDevice)}</ThemedText>
      <ThemedText>Escolha quantos recebem cada função.</ThemedText>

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
              placeholder="Nome da função"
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
        <FieldLabel>Função dos demais jogadores</FieldLabel>
        <TextField
          accessibilityLabel="Função dos demais jogadores"
          value={config.rest}
          onChangeText={(rest) => mudar({ ...config, rest })}
          autoCapitalize="words"
          maxLength={MAX_ROLE_NAME_LENGTH}
        />
        <ThemedText type="small" themeColor={sobra < 0 ? 'danger' : 'textSecondary'}>
          {sobra < 0
            ? `Há ${-sobra} ${sobra === -1 ? 'função a mais' : 'funções a mais'} para ${players.length} ${players.length === 1 ? 'jogador' : 'jogadores'}.`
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

      <SetupFooter>
        <>
          {erro && (
            <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
              {erro}
            </ThemedText>
          )}
          <PrimaryButton label="Distribuir" icon={ACTION_ICONS.comecar} onPress={distribuir} />
        </>
      </SetupFooter>

      <ConfirmDialog
        visible={nomeLista !== null}
        title="Salvar lista?"
        message="A lista vale para todas as sessões. Usar um nome existente substitui a lista anterior."
        confirmLabel="Salvar"
        confirmDisabled={!nomeLista?.trim()}
        onConfirm={() => {
          if (nomeLista?.trim()) saveRoleList(db, nomeLista, config);
          setNomeLista(null);
        }}
        onCancel={() => setNomeLista(null)}>
        <TextField
          accessibilityLabel="Nome da lista"
          placeholder="Nome da lista"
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
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  funcao: {
    gap: Spacing.two,
  },
  quantidade: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
