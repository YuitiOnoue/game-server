import { FieldLabel } from '@/components/field-label';
import { SegmentedControl } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { DEFAULT_GROUP_WORDS, MAX_GROUP_WORDS } from '@/domain/group-words';

type WordSource = 'dictionary' | 'group';

export function WordsSource({
  groupWords,
  onChange,
}: {
  groupWords: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <>
      <SegmentedControl<WordSource>
        label="De onde vêm as palavras"
        accessibilityLabel="De onde vêm as palavras"
        options={[
          { value: 'dictionary', label: 'Dicionário' },
          { value: 'group', label: 'Escritas pelo grupo' },
        ]}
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
