import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { ALL_CATEGORIES_LABEL, categoriesOf, categoryLabel } from '@/domain/dictionary';
import {
  formatSeconds,
  MAX_POINTS,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  TIMER_STEP_SECONDS,
  hasManyRounds,
  type GameLength,
  type ImpostorPresetConfig,
  type VoteMode,
  type WordSource,
} from '@/domain/impostor';
import { useTheme } from '@/hooks/use-theme';

const LENGTH: SegmentOption<GameLength>[] = [
  { value: 'single', label: 'Rodada única' },
  { value: 'multi', label: 'Várias rodadas' },
  { value: 'dynamic', label: 'Dinâmica' },
];
const SOURCE: SegmentOption<WordSource>[] = [
  { value: 'master', label: 'Mestre' },
  { value: 'players', label: 'Jogadores' },
  { value: 'dictionary', label: 'Dicionário' },
];
/** Valor da escolha "todas as categorias" no seletor (IMP-01.11). */
const ALL = '\u0000todas';
const VOTING: SegmentOption<VoteMode>[] = [
  { value: 'open', label: 'Aberta' },
  { value: 'closed', label: 'Fechada' },
];

export type DictionaryCategory = { category: string; count: number };

/**
 * IMP-01.11: categorias do dicionário que o Impostor pode sortear; só as palavras com
 * dica contam quando o impostor a recebe (RF-08.6).
 */
export function useImpostorCategories(requireHint: boolean): DictionaryCategory[] {
  const db = useDatabase();
  return useDbQuery(
    () =>
      categoriesOf(
        dictionaryWordsQuery(db)
          .all()
          .filter((w) => !requireHint || !!w.hint),
      ),
    [dictionaryWords],
    String(requireHint),
  );
}

/** Categoria escolhida, ou `null` (todas) se ela não tem mais palavras no dicionário. */
export function resolveCategory(
  config: Pick<ImpostorPresetConfig, 'dictionaryCategory'>,
  categories: readonly DictionaryCategory[],
): string | null {
  return config.dictionaryCategory != null &&
    categories.some((c) => c.category === config.dictionaryCategory)
    ? config.dictionaryCategory
    : null;
}

type Props = {
  config: ImpostorPresetConfig;
  onChange: (patch: Partial<ImpostorPresetConfig>) => void;
  categories: readonly DictionaryCategory[];
  /** IMP-01.2: maior número de impostores aceito agora. */
  maxImpostors: number;
  /** Texto quando só cabe 1 impostor (ex.: "Com 7 ou mais jogadores, dá para ter 2."). */
  singleImpostorNote?: string;
  /** Escolha do mestre (só na sessão) ou o aviso de que ele é escolhido ao começar. */
  master: ReactNode;
  /** Contagem de palavras do dicionário que ainda não saíram (só na sessão). */
  dictionaryNote?: ReactNode;
  /** Texto e ações da origem "Jogadores" (banco de palavras da sessão). */
  players: ReactNode;
};

/**
 * Campos da configuração do Impostor (IMP-01), usados na Nova partida (IMP-01.8) e no
 * editor de presets do Impostor (RF-10.9).
 */
export function ImpostorConfigFields({
  config,
  onChange,
  categories,
  maxImpostors,
  singleImpostorNote,
  master,
  dictionaryNote,
  players,
}: Props) {
  const theme = useTheme();
  const requireHint = config.impostorGetsHint;
  const category = resolveCategory(config, categories);

  const section = (title: string, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );

  return (
    <>
      {section(
        'Duração',
        <>
          <SegmentedControl
            options={LENGTH}
            value={config.length}
            onChange={(length) => onChange({ length })}
            accessibilityLabel="Duração do jogo"
          />
          <ThemedText type="small" themeColor="textSecondary">
            {config.length === 'single'
              ? 'Uma rodada de dicas e uma votação decidem o jogo.'
              : config.length === 'multi'
                ? 'Eliminações rodada após rodada até um lado vencer.'
                : 'Depois de cada votação, o grupo decide se quer mais uma rodada. Se encerrar, os impostores vencem.'}
          </ThemedText>
          {hasManyRounds(config.length) || maxImpostors > 1 ? (
            <>
              <ThemedText>Impostores</ThemedText>
              <Stepper
                value={Math.min(config.impostorCount, maxImpostors)}
                min={1}
                max={maxImpostors}
                onChange={(impostorCount) => onChange({ impostorCount })}
                label="número de impostores"
              />
            </>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              1 impostor.{singleImpostorNote ? ` ${singleImpostorNote}` : ''}
            </ThemedText>
          )}
        </>,
      )}

      {section(
        'Quem escreve a palavra',
        <>
          <SegmentedControl
            options={SOURCE}
            value={config.wordSource}
            onChange={(wordSource) => onChange({ wordSource })}
            accessibilityLabel="Origem da palavra"
          />
          {config.wordSource === 'master' ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                O mestre escreve a palavra e a dica, conduz o jogo e não joga.
              </ThemedText>
              {master}
            </>
          ) : config.wordSource === 'dictionary' ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                O app sorteia uma palavra {requireHint ? 'com dica ' : ''}do dicionário, sem repetir
                na sessão. Todos jogam.
              </ThemedText>
              {categories.length === 0 ? (
                <ThemedText themeColor="danger">
                  O dicionário não tem palavras{requireHint ? ' com dica' : ''}. Adicione na tela
                  inicial, em Dicionário.
                </ThemedText>
              ) : (
                <>
                  <ThemedText>Categoria</ThemedText>
                  <SegmentedControl
                    options={[
                      { value: ALL, label: ALL_CATEGORIES_LABEL },
                      ...categories.map((c) => ({
                        value: c.category,
                        label: categoryLabel(c.category),
                      })),
                    ]}
                    value={category ?? ALL}
                    onChange={(value) =>
                      onChange({ dictionaryCategory: value === ALL ? null : value })
                    }
                    accessibilityLabel="Categoria"
                    wrap
                  />
                  {dictionaryNote}
                  {/* IMP-01.12 */}
                  <CheckboxRow
                    label="Mostrar as palavras possíveis na rodada"
                    checked={config.wordList}
                    onChange={(wordList) => onChange({ wordList })}
                  />
                  {config.wordList && (
                    <ThemedText type="small" themeColor="textSecondary">
                      Todos podem ver as palavras da categoria, e o palpite do impostor é escolhido
                      nessa lista.
                    </ThemedText>
                  )}
                </>
              )}
            </>
          ) : (
            players
          )}
        </>,
      )}

      {section(
        'Impostor',
        <>
          <CheckboxRow
            label="Impostor recebe a dica"
            checked={config.impostorGetsHint}
            onChange={(impostorGetsHint) => onChange({ impostorGetsHint })}
          />
          <CheckboxRow
            label="Impostor pode tentar adivinhar a palavra"
            checked={config.impostorCanGuess}
            onChange={(impostorCanGuess) => onChange({ impostorCanGuess })}
          />
        </>,
      )}

      {section(
        'Votação',
        <>
          <SegmentedControl
            options={VOTING}
            value={config.voting}
            onChange={(voting) => onChange({ voting })}
            accessibilityLabel="Tipo de votação"
          />
          <ThemedText type="small" themeColor="textSecondary">
            {config.voting === 'open'
              ? 'O grupo vota em voz alta e marca no app quem saiu.'
              : 'O celular passa por quem está no jogo e cada um vota em segredo. Empate: ninguém sai.'}
          </ThemedText>
        </>,
      )}

      {section(
        'Timer da rodada de dicas',
        <>
          <CheckboxRow
            label="Usar timer"
            checked={config.timer.enabled}
            onChange={(enabled) => onChange({ timer: { ...config.timer, enabled } })}
          />
          {config.timer.enabled && (
            <Stepper
              value={config.timer.seconds}
              min={MIN_TIMER_SECONDS}
              max={MAX_TIMER_SECONDS}
              step={TIMER_STEP_SECONDS}
              format={formatSeconds}
              onChange={(seconds) => onChange({ timer: { ...config.timer, seconds } })}
              label="duração do timer"
            />
          )}
        </>,
      )}

      {section(
        'Pontos por vitória',
        <>
          <ThemedText>Cada inocente</ThemedText>
          <Stepper
            value={config.points.innocents}
            min={0}
            max={MAX_POINTS}
            onChange={(innocents) => onChange({ points: { ...config.points, innocents } })}
            label="pontos dos inocentes"
          />
          <ThemedText>Cada impostor</ThemedText>
          <Stepper
            value={config.points.impostors}
            min={0}
            max={MAX_POINTS}
            onChange={(impostors) => onChange({ points: { ...config.points, impostors } })}
            label="pontos do impostor"
          />
        </>,
      )}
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
