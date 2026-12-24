import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupFooter } from '@/components/setup-screen';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { lastStopConfig, startStop } from '@/db/stop-repository';
import { useDbQuery } from '@/db/use-db-query';
import { joinNames } from '@/domain/match';
import {
  addStopCategory,
  DEFAULT_STOP_CONFIG,
  HARD_LETTERS,
  MAX_STOP_CATEGORY_LENGTH,
  MAX_STOP_ROUNDS,
  MIN_STOP_PLAYERS,
  STOP_CATEGORIES,
  STOP_ROUND_OPTIONS,
  stopCategoryErrorMessage,
} from '@/domain/stop';
import { useTheme } from '@/hooks/use-theme';

const ROUND_LABELS: Record<string, string> = {
  null: 'Sem timer',
  60: '1 min',
  120: '2 min',
  180: '3 min',
};

const DEFAULT_ROUND_COUNT = DEFAULT_STOP_CONFIG.rounds ?? 5;

/** STP-01: categorias, tempo, rodadas e letras. */
export function StopSetup({
  sessionId,
  oneDevice,
  onStarted,
}: {
  sessionId: number;
  /** Partida offline: o jogo fica só neste celular, mesmo com a sala aberta (RF-14.16). */
  oneDevice: boolean;
  onStarted: (matchId: number) => void;
}) {
  const db = useDatabase();
  const theme = useTheme();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const [config, setConfig] = useState(() => lastStopConfig(db, sessionId) ?? DEFAULT_STOP_CONFIG);
  // Sugeridas mais as do grupo, na ordem em que apareceram; desmarcar não tira da tela.
  const [options, setOptions] = useState<string[]>(() => [
    ...new Set([...STOP_CATEGORIES, ...config.categories]),
  ]);
  // Alternar para "Sem limite" e voltar mantém o número escolhido.
  const [roundCount, setRoundCount] = useState(config.rounds ?? DEFAULT_ROUND_COUNT);
  const [nova, setNova] = useState('');
  const [erroCategoria, setErroCategoria] = useState<string>();
  const [erro, setErro] = useState<string>();
  const enough = players.length >= MIN_STOP_PLAYERS;

  const marcar = (category: string, checked: boolean) => {
    if (!checked) {
      setErroCategoria(undefined);
      setConfig({ ...config, categories: config.categories.filter((c) => c !== category) });
      return;
    }
    const result = addStopCategory(config.categories, category);
    setErroCategoria(result.ok ? undefined : stopCategoryErrorMessage[result.error]);
    if (result.ok) setConfig({ ...config, categories: result.categories });
  };
  const adicionar = () => {
    // Digitar uma sugerida desmarcada só a marca, sem criar outra igual.
    const existing = options.find((o) => !addStopCategory([o], nova).ok);
    if (nova.trim() && existing && !config.categories.includes(existing)) {
      marcar(existing, true);
      setNova('');
      return;
    }
    const result = addStopCategory(config.categories, nova);
    setErroCategoria(result.ok ? undefined : stopCategoryErrorMessage[result.error]);
    if (!result.ok) return;
    setConfig({ ...config, categories: result.categories });
    setOptions([...options, result.categories[result.categories.length - 1]]);
    setNova('');
  };
  const comecar = () => {
    const matchId = startStop(
      db,
      sessionId,
      players.map((p) => p.id),
      config,
      oneDevice,
    );
    if (matchId === null) {
      setErro('Já há uma partida de Stop em andamento. Continue pelo menu.');
    } else {
      onStarted(matchId);
    }
  };

  return (
    <>
      <ThemedText>
        {oneDevice
          ? 'O app sorteia uma letra e cada um escreve no papel uma palavra por categoria. Quem termina primeiro grita Stop!'
          : 'O app sorteia uma letra e cada um escreve no próprio celular uma palavra por categoria. Quem termina primeiro toca em Stop!'}
      </ThemedText>
      {!enough && <Notice text={`O Stop precisa de pelo menos ${MIN_STOP_PLAYERS} jogadores.`} />}

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <FieldLabel>Categorias</FieldLabel>
        {options.map((category) => (
          <CheckboxRow
            key={category}
            label={category}
            checked={config.categories.includes(category)}
            onChange={(checked) => marcar(category, checked)}
          />
        ))}
        <TextField
          accessibilityLabel="Nova categoria"
          placeholder="Outra categoria"
          value={nova}
          onChangeText={(text) => {
            setNova(text);
            setErroCategoria(undefined);
          }}
          maxLength={MAX_STOP_CATEGORY_LENGTH}
          onSubmitEditing={adicionar}
        />
        {erroCategoria && (
          <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
            {erroCategoria}
          </ThemedText>
        )}
        <PrimaryButton
          label="Adicionar categoria"
          icon={ACTION_ICONS.criar}
          variant="secondary"
          size="medium"
          disabled={!nova.trim()}
          onPress={adicionar}
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SegmentedControl<string>
          label="Tempo da rodada"
          accessibilityLabel="Tempo da rodada"
          wrap
          options={STOP_ROUND_OPTIONS.map((s) => ({
            value: String(s),
            label: ROUND_LABELS[String(s)],
          }))}
          value={String(config.seconds)}
          onChange={(value) =>
            setConfig({
              ...config,
              seconds: STOP_ROUND_OPTIONS.find((s) => String(s) === value) ?? null,
            })
          }
        />
        <SegmentedControl<'fixed' | 'open'>
          label="Rodadas"
          accessibilityLabel="Rodadas"
          options={[
            { value: 'fixed', label: 'Número fixo' },
            {
              value: 'open',
              label: 'Sem limite',
              description: 'No fim de cada rodada, o app pergunta se o grupo continua ou encerra.',
            },
          ]}
          value={config.rounds === null ? 'open' : 'fixed'}
          onChange={(value) =>
            setConfig({ ...config, rounds: value === 'open' ? null : roundCount })
          }
        />
        {config.rounds !== null && (
          <Stepper
            label="rodadas"
            value={config.rounds}
            min={1}
            max={MAX_STOP_ROUNDS}
            onChange={(rounds) => {
              setRoundCount(rounds);
              setConfig({ ...config, rounds });
            }}
          />
        )}
        <CheckboxRow
          label={`Incluir letras difíceis (${joinNames(HARD_LETTERS)})`}
          checked={config.hardLetters}
          onChange={(hardLetters) => setConfig({ ...config, hardLetters })}
        />
      </View>

      {erro && (
        <ThemedText accessibilityRole="alert" themeColor="danger">
          {erro}
        </ThemedText>
      )}

      <SetupFooter>
        <>
          <PrimaryButton
            label="Começar Stop"
            icon={ACTION_ICONS.comecar}
            disabled={!enough || config.categories.length === 0}
            onPress={comecar}
          />
        </>
      </SetupFooter>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
