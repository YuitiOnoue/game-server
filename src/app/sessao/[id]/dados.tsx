import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { IconButton } from '@/components/icon-button';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, ScreenContent, Spacing } from '@/constants/theme';
import { TextField } from '@/components/text-field';
import {
  getDiceSelection,
  getNumberRange,
  saveDiceSelection,
  saveNumberRange,
  saveRoll,
} from '@/db/dice-repository';
import type { AppDatabase } from '@/db/types';
import {
  describeSelection,
  LETTER_DIE,
  MAX_DICE_PER_TYPE,
  NUMBER_DIE_KEY,
  parseRangeBound,
  rollDice,
  sanitizeSelection,
  selectedDiceCount,
  type DiceSelection,
  type DieType,
} from '@/domain/dice';
import { PedirJogador } from '@/components/online/pedir-jogador';
import { SalaAviso } from '@/components/online/sala-aviso';
import { InlinePlayerName } from '@/components/player-color-mark';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { telaEscolhaDados } from '@/domain/online/ferramentas';
import { useFerramentaOnline, useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { useSessionDice } from '@/hooks/use-session-dice';
import { useTheme } from '@/hooks/use-theme';

/** Subtítulo de cada opção: faixa dos dados padrão ou as faces do personalizado. */
function describeDie(die: DieType): string {
  if (die.playerIds) return `Sorteia um jogador: ${die.faces.join(', ')}`;
  if (die.key === 'coin') return 'Cara ou coroa';
  if (die.range) return `Sorteia um número de ${die.range.min} a ${die.range.max}`;
  if (die.key === LETTER_DIE.key) return 'Sorteia uma letra de A a Z';
  if (!die.key.startsWith('custom:')) return `1 a ${die.faces.length}`;
  return `${die.faces.length} faces: ${die.faces.join(', ')}`;
}

/**
 * Campos "De" e "Até" do dado "Número" (RF-06.13). O intervalo é salvo na sessão
 * a cada mudança em que os dois valores são inteiros válidos; "De" maior que "Até" é aceito.
 */
function NumberRangeFields({ db, sessionId }: { db: AppDatabase; sessionId: number }) {
  const theme = useTheme();
  const [initial] = useState(() => getNumberRange(db, sessionId));
  const [from, setFrom] = useState(String(initial.min));
  const [to, setTo] = useState(String(initial.max));

  // Grava só quando a pessoa muda um campo: abrir a tela não escreve no banco (RF-06.9).
  const save = (nextFrom: string, nextTo: string) => {
    const min = parseRangeBound(nextFrom);
    const max = parseRangeBound(nextTo);
    if (min !== null && max !== null) saveNumberRange(db, sessionId, { min, max });
  };

  const field = (label: string, value: string, onChange: (text: string) => void) => (
    <View style={styles.rangeField}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextField
        value={value}
        onChangeText={onChange}
        keyboardType="numbers-and-punctuation"
        accessibilityLabel={`${label} (dado Número)`}
        invalid={parseRangeBound(value) === null}
        maxLength={8}
        selectTextOnFocus
        style={{ backgroundColor: theme.background }}
      />
    </View>
  );

  return (
    <View style={styles.rangeRow}>
      {field('De', from, (text) => {
        setFrom(text);
        save(text, to);
      })}
      {field('Até', to, (text) => {
        setTo(text);
        save(from, text);
      })}
    </View>
  );
}

/** Tela única de dados e moeda (RF-06.9). */
export default function DiceScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const params = { id: String(sessionId) };

  // Em tela estreita, o nome do dado fica menor para aparecer inteiro.
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 360;

  const dice = useSessionDice(db, sessionId);
  const colors = usePlayerColors(sessionId);

  // A seleção fica salva na sessão e continua escolhida ao voltar do resultado.
  const [rawSelection, setRawSelection] = useState<DiceSelection>(() =>
    getDiceSelection(db, sessionId),
  );
  const selection = sanitizeSelection(rawSelection, dice);
  const count = selectedDiceCount(selection);

  // Grava só quando a pessoa muda a seleção: abrir a tela não escreve no banco (RF-06.9).
  const changeSelection = (next: DiceSelection) => {
    setRawSelection(next);
    saveDiceSelection(db, sessionId, next);
  };

  const setCount = (key: string, value: number) =>
    changeSelection(sanitizeSelection({ ...selection, [key]: value }, dice));

  // RF-06.15: os convidados veem os dados escolhidos e, no resultado, podem rolar também.
  const { sala, jogadores } = useSalaFerramenta(sessionId);
  const online = sala !== null && !sala.ocupada;
  const chosen = describeSelection(selection, dice);
  useFerramentaOnline(sessionId, sala, jogadores, () => telaEscolhaDados(chosen));

  const play = () => {
    const rollId = saveRoll(db, sessionId, rollDice(selection, dice));
    router.push({
      pathname: '/sessao/[id]/jogada',
      params: { ...params, rollId, ...(online && { quem: String(sala.hostId) }) },
    });
  };

  return (
    <ThemedView style={styles.container}>
      {/* Histórico só dos dados como ícone no topo (RF-06.11). */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderIconButton
              edge="right"
              icon="history"
              accessibilityLabel="Histórico de dados"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/historico',
                  params: { ...params, tipo: 'dados' },
                })
              }
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <SalaAviso sala={sala} />
        {dice.map((die) => {
          const isCustom = die.key.startsWith('custom:');
          return (
            <View key={die.key} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.row}>
                <View style={styles.info}>
                  <View style={styles.titleRow}>
                    <ThemedText
                      type="subtitle"
                      style={[styles.label, narrow && styles.labelNarrow]}
                      numberOfLines={2}>
                      {die.label}
                    </ThemedText>
                    {isCustom && (
                      <IconButton
                        icon="✎"
                        accessibilityLabel={`Editar dado ${die.label}`}
                        onPress={() =>
                          router.push({
                            pathname: '/sessao/[id]/dado',
                            params: {
                              ...params,
                              dieId: die.key.slice('custom:'.length),
                            },
                          })
                        }
                      />
                    )}
                  </View>
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    numberOfLines={2}
                    accessibilityLabel={die.playerIds ? describeDie(die) : undefined}>
                    {die.playerIds ? (
                      <>
                        Sorteia um jogador:{' '}
                        {die.faces.map((name, i) => (
                          <Fragment key={name}>
                            {i > 0 ? ', ' : ''}
                            <InlinePlayerName name={name} color={colors[die.playerIds![i]]} />
                          </Fragment>
                        ))}
                      </>
                    ) : (
                      describeDie(die)
                    )}
                  </ThemedText>
                </View>
                <Stepper
                  compact={narrow}
                  value={selection[die.key] ?? 0}
                  min={0}
                  max={MAX_DICE_PER_TYPE}
                  onChange={(value) => setCount(die.key, value)}
                  label={`quantidade de ${die.label}`}
                />
              </View>
              {die.key === NUMBER_DIE_KEY && <NumberRangeFields db={db} sessionId={sessionId} />}
            </View>
          );
        })}

        <View style={styles.actions}>
          <PrimaryButton
            label="Adicionar dado personalizado"
            icon={ACTION_ICONS.criar}
            variant="secondary"
            onPress={() => router.push({ pathname: '/sessao/[id]/dado', params })}
          />
        </View>
      </ScrollView>

      <ScreenFooter>
        <View style={styles.summaryRow}>
          <ThemedText themeColor="textSecondary" style={styles.summary} numberOfLines={2}>
            {count === 0 ? 'Escolha os dados com + e −.' : chosen}
          </ThemedText>
          {count > 0 && (
            <PrimaryButton
              label="Zerar"
              icon={ACTION_ICONS.zerar}
              variant="warning"
              size="medium"
              onPress={() => changeSelection({})}
            />
          )}
        </View>
        {online && sala.conectados.length > 0 && (
          <View style={styles.online}>
            <PrimaryButton
              label="Cada um rola"
              icon={ACTION_ICONS.salaOnline}
              variant="secondary"
              size="medium"
              disabled={count === 0}
              onPress={() => router.push({ pathname: '/sessao/[id]/jogada', params })}
              style={styles.metade}
            />
            <PedirJogador
              acao="rolar"
              detalhe={chosen}
              sala={sala}
              jogadores={jogadores}
              curto
              disabled={count === 0}
              pedir={(jogador) =>
                router.push({
                  pathname: '/sessao/[id]/jogada',
                  params: { ...params, pedido: String(jogador) },
                })
              }
            />
          </View>
        )}
        <PrimaryButton label="Jogar" icon="dice-multiple" disabled={count === 0} onPress={play} />
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.two,
  },
  card: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.field,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  rangeField: {
    flex: 1,
    gap: 2,
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
    fontSize: 24,
    lineHeight: 30,
  },
  labelNarrow: {
    fontSize: 18,
    lineHeight: 24,
  },
  actions: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  online: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  metade: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  summary: {
    flex: 1,
  },
});
