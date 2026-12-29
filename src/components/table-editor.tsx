import { View } from 'react-native';
import { CheckboxRow } from './checkbox-row';
import { ThemedText } from './themed-text';
import { formError, type MatchForm } from '@/domain/match-form';
import { emptyTable } from '@/domain/table';

export function TableEditor({
  form,
  onChange,
}: {
  form: MatchForm;
  onChange: (f: MatchForm) => void;
}) {
  const table = form.table ?? emptyTable;
  const error = formError(form);
  return (
    <View>
      <CheckboxRow
        label="Usar placar"
        checked={table.score}
        onChange={(score) => onChange({ ...form, table: { ...table, score } })}
      />
      {error && <ThemedText themeColor="danger">{error}</ThemedText>}
    </View>
  );
}
