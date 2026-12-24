import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryPicker } from '@/components/category-picker';
import { CheckboxRow } from '@/components/checkbox-row';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { OriginControl } from '@/components/words-source';
import { Spacing } from '@/constants/theme';
import { availableCategory, type DictionaryCategory } from '@/domain/dictionary';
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
  { value: 'dynamic', label: 'Dinâmica' },
  { value: 'single', label: 'Rodada única' },
  { value: 'multi', label: 'Várias rodadas' },
];
/** Só o Impostor tem mestre (RF-08.11). */
const MASTER: SegmentOption<WordSource>[] = [{ value: 'master', label: 'Mestre' }];
const VOTING: SegmentOption<VoteMode>[] = [
  { value: 'open', label: 'Aberta' },
  { value: 'closed', label: 'Fechada' },
];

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
  /** Texto e ações da origem "Escritas pelo grupo" (banco de palavras da sessão). */
  players: ReactNode;
};

/**
 * Campos da configuração do Impostor (IMP-01), usados na Partida offline ou online (IMP-01.8) e no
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
  const category = availableCategory(config.dictionaryCategory, categories);

  const section = (title: string | null, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      {title && <ThemedText type="smallBold">{title}</ThemedText>}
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
        null,
        <>
          <OriginControl<WordSource>
            dictionary="dictionary"
            group="players"
            extra={MASTER}
            value={config.wordSource}
            onChange={(wordSource) => onChange({ wordSource })}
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
                  O dicionário não tem palavras{requireHint ? ' com dica' : ''}. Adicione em
                  Dicionário, no fim da aba Ferramentas.
                </ThemedText>
              ) : (
                <>
                  <CategoryPicker
                    allowAll
                    categories={categories}
                    value={category}
                    onChange={(dictionaryCategory) => onChange({ dictionaryCategory })}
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
