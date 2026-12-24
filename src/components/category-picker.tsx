import { useDatabase } from '@/components/database-provider';
import { SegmentedControl } from '@/components/segmented-control';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import {
  ALL_CATEGORIES_LABEL,
  categoriesOf,
  categoryLabel,
  type DictionaryCategory,
} from '@/domain/dictionary';

/** Valor da opção "Todas (aleatório)" no seletor (nenhuma categoria tem esse nome). */
const ALL = '\u0000todas';

/**
 * Categorias do dicionário que um jogo pode sortear (RF-08.7): com `requireHint`, só contam as
 * palavras com dica (RF-08.6); com `requireForbidden`, só as com proibidas (PRO-01.2).
 */
export function useWordCategories({
  requireHint = false,
  requireForbidden = false,
}: { requireHint?: boolean; requireForbidden?: boolean } = {}): DictionaryCategory[] {
  const db = useDatabase();
  return useDbQuery(
    () =>
      categoriesOf(
        dictionaryWordsQuery(db)
          .all()
          .filter(
            (w) => (!requireHint || !!w.hint) && (!requireForbidden || w.forbidden.length > 0),
          ),
      ),
    [dictionaryWords],
    `${requireHint}|${requireForbidden}`,
  );
}

type CategoryPickerProps = { categories: readonly DictionaryCategory[] } & (
  | { allowAll: true; value: string | null; onChange: (category: string | null) => void }
  | { allowAll?: false; value: string | undefined; onChange: (category: string) => void }
);

/** Seletor "Categoria" dos jogos (RF-08.7). Com `allowAll`, `null` é "Todas (aleatório)". */
export function CategoryPicker(props: CategoryPickerProps) {
  const options = props.categories.map(({ category }) => ({
    value: category,
    label: categoryLabel(category),
  }));
  return (
    <SegmentedControl<string>
      label="Categoria"
      accessibilityLabel="Categoria"
      wrap
      options={props.allowAll ? [{ value: ALL, label: ALL_CATEGORIES_LABEL }, ...options] : options}
      value={props.allowAll ? (props.value ?? ALL) : props.value}
      onChange={(value) => {
        if (props.allowAll) props.onChange(value === ALL ? null : value);
        else props.onChange(value);
      }}
    />
  );
}
