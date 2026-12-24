import { FieldLabel } from '@/components/field-label';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { DEFAULT_GROUP_WORDS, MAX_GROUP_WORDS } from '@/domain/group-words';

/**
 * "De onde vêm as palavras" (RF-08.11): a mesma escolha, com os mesmos nomes e na mesma ordem,
 * em Palavras e nos jogos. Cada um passa os seus valores, que já estão salvos nas sessões.
 */
export function OriginControl<T extends string>({
  label = 'De onde vêm as palavras',
  groupLabel = 'Escritas pelo grupo',
  dictionary,
  group,
  extra = [],
  descriptions,
  value,
  onChange,
}: {
  label?: string;
  groupLabel?: string;
  /** Valor da opção "Dicionário". */
  dictionary: T;
  /** Valor da opção "Escritas pelo grupo". */
  group: T;
  /** Opções que só um jogo tem, ex.: "Mestre" no Impostor. */
  extra?: readonly SegmentOption<T>[];
  descriptions?: Partial<Record<T, string>>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SegmentedControl<T>
      label={label}
      accessibilityLabel={label}
      options={[
        { value: dictionary, label: 'Dicionário', description: descriptions?.[dictionary] },
        { value: group, label: groupLabel, description: descriptions?.[group] },
        ...extra,
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

/** Origem das palavras com a quantidade que cada jogador escreve; `undefined` = dicionário. */
export function WordsSource({
  groupWords,
  onChange,
}: {
  groupWords: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <>
      <OriginControl<'dictionary' | 'group'>
        dictionary="dictionary"
        group="group"
        value={groupWords === undefined ? 'dictionary' : 'group'}
        onChange={(source) =>
          onChange(source === 'group' ? (groupWords ?? DEFAULT_GROUP_WORDS) : undefined)
        }
      />
      {groupWords !== undefined && (
        <>
          <FieldLabel>Palavras por jogador</FieldLabel>
          <Stepper
            label="Palavras por jogador"
            value={groupWords}
            min={1}
            max={MAX_GROUP_WORDS}
            onChange={onChange}
          />
        </>
      )}
    </>
  );
}
