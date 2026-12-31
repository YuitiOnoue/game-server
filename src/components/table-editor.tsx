import { useState } from 'react';
import { View } from 'react-native';
import { CheckboxRow } from './checkbox-row';
import { ConfirmDialog } from './confirm-dialog';
import { PrimaryButton } from './primary-button';
import { SegmentedControl } from './segmented-control';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';
import { Stepper } from './stepper';
import { Spacing } from '@/constants/theme';
import { MAX_COUNTER_NAME_LENGTH } from '@/domain/counters';
import { formError, formFromConfig, type MatchForm } from '@/domain/match-form';
import { DEFAULT_MATCH_CONFIG } from '@/domain/preset';
import {
  cardExample,
  emptyTable,
  removeComponent,
  tableError,
  type ComponentConfig,
  type CounterConfig,
  type RuleConfig,
  type TableConfig,
  type Scope,
} from '@/domain/table';

const scopes = [
  { value: 'player', label: 'Jogador' },
  { value: 'team', label: 'Time' },
  { value: 'table', label: 'Mesa' },
] as const;
const gap = { gap: Spacing.two };
type EditorProps = {
  table: TableConfig;
  component?: ComponentConfig;
  save: (t: TableConfig) => void;
  cancel: () => void;
};

function EditField({ table, component, save, cancel }: EditorProps) {
  const [kind, setKind] = useState<ComponentConfig['kind']>(component?.kind ?? 'counter');
  const [scope, setScope] = useState<Scope>(component?.scope ?? 'player');
  const [name, setName] = useState(component?.name ?? '');
  const counter = component?.kind === 'counter' ? component : null;
  const [reset, setReset] = useState(counter?.reset ?? false);
  const [sum, setSum] = useState(counter?.sum ?? false);
  const [numbers, setNumbers] = useState({
    initial: String(counter?.initial ?? 0),
    step: String(counter?.step ?? 1),
    min: String(component?.min ?? 0),
    max: String(component?.max ?? 99),
  });
  const numberField = (k: keyof typeof numbers, label: string) => (
    <View style={{ flex: 1 }}>
      <ThemedText type="small">{label}</ThemedText>
      <TextField
        accessibilityLabel={label}
        value={numbers[k]}
        keyboardType="numbers-and-punctuation"
        selectTextOnFocus
        onChangeText={(text) => {
          if (/^-?\d{0,4}$/.test(text)) setNumbers({ ...numbers, [k]: text });
        }}
      />
    </View>
  );
  const id =
    component?.id ?? 'c' + (1 + Math.max(0, ...table.components.map((c) => Number(c.id.slice(1)))));
  const parse = (s: string) => (s === '' ? NaN : Number(s));
  const base = { id, name: name.trim(), scope, min: parse(numbers.min), max: parse(numbers.max) };
  const item: ComponentConfig =
    kind === 'counter'
      ? { ...base, kind, initial: parse(numbers.initial), step: parse(numbers.step), reset, sum }
      : { ...base, kind };
  const next = {
    ...table,
    components: component
      ? table.components.map((c) => (c.id === id ? item : c))
      : [...table.components, item],
  };
  const error = tableError(next);
  return (
    <ConfirmDialog
      visible
      title={component ? 'Editar componente' : 'Adicionar componente'}
      confirmLabel={component ? 'Salvar componente' : 'Adicionar à mesa'}
      confirmDisabled={!!error}
      onConfirm={() => save(next)}
      onCancel={cancel}>
      <View style={gap}>
        {!component && (
          <SegmentedControl
            options={[
              { value: 'counter', label: 'Contador' },
              { value: 'input', label: 'Resultado' },
            ]}
            value={kind}
            onChange={setKind}
            accessibilityLabel="Tipo de componente"
          />
        )}
        <ThemedText type="small">
          {kind === 'input'
            ? 'Informe o resultado ao fechar cada rodada.'
            : 'Ajuste o valor durante a partida.'}
        </ThemedText>
        <TextField
          value={name}
          onChangeText={setName}
          maxLength={MAX_COUNTER_NAME_LENGTH}
          accessibilityLabel="Nome do componente"
          placeholder={kind === 'counter' ? 'Ex. Moedas' : 'Ex. Vazas realizadas'}
        />
        <SegmentedControl
          options={scopes}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Controlar por"
          label="Controlar por"
        />
        <View style={{ ...gap, flexDirection: 'row' }}>
          {numberField('min', 'Mínimo')}
          {numberField('max', 'Máximo')}
        </View>
        {kind === 'counter' && (
          <>
            <View style={{ ...gap, flexDirection: 'row' }}>
              {numberField('initial', 'Valor inicial')}
              {numberField('step', 'Passo')}
            </View>
            <CheckboxRow label="Restaurar ao fechar rodada" checked={reset} onChange={setReset} />
            <CheckboxRow label="Mostrar soma" checked={sum} onChange={setSum} />
          </>
        )}
        {name && error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      </View>
    </ConfirmDialog>
  );
}

function DifferenceEditor({ table, save, cancel }: EditorProps) {
  const counters = table.components.filter((c): c is CounterConfig => c.kind === 'counter');
  const inputs = table.components.filter((c) => c.kind === 'input');
  const [draft, set] = useState<Partial<RuleConfig>>(table.difference ?? { automatic: true });
  const source = counters.find((c) => c.id === draft.source);
  const choose = (label: string, key: 'source' | 'input' | 'target', items: ComponentConfig[]) =>
    items.length ? (
      <SegmentedControl
        options={items.map((c) => ({ value: c.id, label: c.name }))}
        value={draft[key]}
        label={label}
        accessibilityLabel={label}
        wrap
        onChange={(v) =>
          set(key === 'source' ? { source: v, automatic: draft.automatic } : { ...draft, [key]: v })
        }
      />
    ) : null;
  const rule: RuleConfig | null =
    draft.source && draft.input && draft.target
      ? {
          source: draft.source,
          input: draft.input,
          target: draft.target,
          automatic: !!draft.automatic,
        }
      : null;
  return (
    <ConfirmDialog
      visible
      title="Descontar a diferença"
      confirmLabel="Salvar regra"
      confirmDisabled={!rule}
      onConfirm={() => {
        if (rule) save({ ...table, difference: rule });
      }}
      onCancel={cancel}>
      <View style={gap}>
        <ThemedText type="small">
          Ao fechar a rodada, descontar a diferença absoluta entre um contador e o resultado
          informado.
        </ThemedText>
        {choose('Comparar', 'source', counters)}
        {choose(
          'Com o resultado',
          'input',
          inputs.filter((c) => c.scope === source?.scope),
        )}
        {choose(
          'Descontar de',
          'target',
          counters.filter((c) => c.scope === source?.scope && c !== source && !c.reset),
        )}
        {!rule && (
          <ThemedText type="small">
            Use dois contadores e um resultado do mesmo grupo. O destino deve acumular valores.
          </ThemedText>
        )}
        <CheckboxRow
          label="Apuração automática"
          checked={!!draft.automatic}
          onChange={(automatic) => set({ ...draft, automatic })}
        />
      </View>
    </ConfirmDialog>
  );
}

export function TableEditor({
  form,
  onChange,
  allowExample = true,
}: {
  form: MatchForm;
  onChange: (f: MatchForm) => void;
  allowExample?: boolean;
}) {
  const t = form.table ?? emptyTable;
  const [modal, show] = useState<'score' | 'add' | 'example' | 'rule' | 'remove' | 'edit' | null>(
    null,
  );
  const [id, select] = useState('');
  const selected = t.components.find((c) => c.id === id);
  const cancel = () => show(null);
  const save = (table: TableConfig) => {
    onChange({ ...form, table });
    cancel();
  };
  const props = { table: t, save, cancel };
  const individual = t.components.filter(
    (c): c is CounterConfig => c.kind === 'counter' && c.scope === 'player' && !c.reset,
  );
  const options = [
    { value: '', label: 'Manual' },
    ...individual.map((c) => ({ value: c.id, label: c.name })),
  ];
  const eliminationOptions = [
    { value: '', label: 'Manual' },
    ...individual.map((c) => ({
      value: c.id,
      label: c.name,
      disabledReason:
        c.initial <= 0 || c.min > 0
          ? 'O contador deve começar acima de zero e permitir chegar a zero.'
          : undefined,
    })),
  ];
  const d = t.difference;
  const label = (key: string) => t.components.find((c) => c.id === key)?.name;
  const dependencies = [
    d && [d.target, d.input, d.source].includes(id) && 'desconto da diferença',
    t.eliminate === id && 'eliminação',
    t.highest === id && 'vitória',
  ].filter(Boolean);
  const error = formError(form);
  return (
    <View style={gap}>
      {allowExample && (
        <PrimaryButton
          label="Usar exemplo"
          icon="cards-outline"
          variant="secondary"
          size="medium"
          onPress={() => show('example')}
        />
      )}
      <CheckboxRow
        label="Usar placar"
        checked={t.score}
        onChange={(score) =>
          score && (t.highest || t.eliminate) ? show('score') : save({ ...t, score })
        }
      />
      {t.components.map((c) => (
        <View key={c.id} style={gap}>
          <ThemedText type="smallBold">
            {c.name} · {scopes.find((s) => s.value === c.scope)?.label}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {c.kind === 'counter'
              ? 'Início ' +
                c.initial +
                ' · passo ' +
                c.step +
                (c.reset ? ' · restaura a cada rodada' : '')
              : 'Resultado ao fechar rodada'}{' '}
            · {c.min} a {c.max}
          </ThemedText>
          <View style={{ ...gap, flexDirection: 'row' }}>
            <PrimaryButton
              style={{ flex: 1 }}
              label="Editar"
              accessibilityLabel={'Editar ' + c.name}
              icon="pencil"
              size="medium"
              variant="secondary"
              onPress={() => {
                select(c.id);
                show('edit');
              }}
            />
            <PrimaryButton
              style={{ flex: 1 }}
              label="Remover"
              accessibilityLabel={'Remover ' + c.name}
              icon="delete-outline"
              size="medium"
              variant="danger"
              onPress={() => {
                select(c.id);
                show('remove');
              }}
            />
          </View>
        </View>
      ))}
      <PrimaryButton
        label="Adicionar componente"
        icon="plus"
        variant="secondary"
        size="medium"
        onPress={() => show('add')}
      />
      {(t.components.length > 0 || t.minPlayers !== undefined) && (
        <>
          <ThemedText type="smallBold">Mínimo de jogadores</ThemedText>
          <Stepper
            label="mínimo de jogadores"
            value={t.minPlayers ?? 1}
            min={1}
            max={99}
            onChange={(minPlayers) => save({ ...t, minPlayers })}
          />
          <ThemedText type="smallBold">Regras ao fechar rodada</ThemedText>
          {d && (
            <ThemedText>
              {label(d.target)} perde a diferença entre {label(d.source)} e {label(d.input)} ·{' '}
              {d.automatic ? 'Automática' : 'Manual'}
            </ThemedText>
          )}
          <PrimaryButton
            label={d ? 'Editar desconto' : 'Descontar diferença'}
            icon="calculator"
            variant="secondary"
            size="medium"
            onPress={() => show('rule')}
          />
          {d && (
            <PrimaryButton
              label="Remover desconto"
              icon="minus"
              variant="danger"
              size="medium"
              onPress={() => save({ ...t, difference: undefined })}
            />
          )}
          {!t.score && individual.length > 0 && (
            <>
              <SegmentedControl
                options={options}
                value={t.highest ?? ''}
                label="Maior valor vence"
                accessibilityLabel="Maior valor vence"
                wrap
                onChange={(v) => save({ ...t, highest: v || undefined })}
              />
              <SegmentedControl
                options={eliminationOptions}
                value={t.eliminate ?? ''}
                label="Eliminar ao zerar"
                accessibilityLabel="Eliminar ao zerar"
                wrap
                onChange={(v) => save({ ...t, eliminate: v || undefined })}
              />
            </>
          )}
        </>
      )}
      {error && <ThemedText themeColor="danger">{error}</ThemedText>}
      {(modal === 'add' || modal === 'edit') && (
        <EditField {...props} component={modal === 'edit' ? selected : undefined} />
      )}
      {modal === 'score' && (
        <ConfirmDialog
          visible
          title="Usar placar?"
          message="O placar substitui as regras de vitória e eliminação dos contadores."
          confirmLabel="Usar placar"
          onConfirm={() => save({ ...t, score: true, highest: undefined, eliminate: undefined })}
          onCancel={cancel}
        />
      )}
      {modal === 'rule' && <DifferenceEditor {...props} />}
      {modal === 'remove' && (
        <ConfirmDialog
          visible
          title={'Remover ' + selected?.name + '?'}
          message={
            dependencies.length
              ? 'Também remove as regras de ' + dependencies.join(', ') + '.'
              : undefined
          }
          confirmLabel="Remover"
          tone="danger"
          onConfirm={() => save(removeComponent(t, id))}
          onCancel={cancel}
        />
      )}
      {allowExample && modal === 'example' && (
        <ConfirmDialog
          visible
          title="Usar exemplo"
          message="Fodinha com vidas, apostas e vazas realizadas. Substitui a configuração desta mesa."
          confirmLabel="Usar Fodinha"
          onCancel={cancel}
          onConfirm={() => {
            onChange(
              formFromConfig(
                { ...DEFAULT_MATCH_CONFIG, turnUnit: 'none', shortcuts: [], table: cardExample },
                'list',
              ),
            );
            cancel();
          }}
        />
      )}
    </View>
  );
}
