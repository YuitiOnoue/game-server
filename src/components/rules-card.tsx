import { StyleSheet } from 'react-native';

import { Card } from '@/components/card';
import { MatchConfigForm } from '@/components/match-config-form';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { formError, matchSummary, type MatchForm } from '@/domain/match-form';
import { UTILITY_SHORTCUTS } from '@/domain/preset';

type RulesCardProps = {
  value: MatchForm;
  onChange: (form: MatchForm) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableEditor?: 'preset' | 'components' | 'none';
  /** De onde vieram as regras. */
  note?: string;
  /** Até onde valem os ajustes; aparece com as regras abertas. */
  hint?: string;
  /** Volta às regras padrão. Sem ela, o botão não aparece. */
  onReset?: () => void;
};

/** Resumo das regras da partida, com os ajustes recolhidos (RF-10.16). */
export function RulesCard({
  value,
  onChange,
  open,
  onOpenChange,
  tableEditor = 'preset',
  note,
  hint,
  onReset,
}: RulesCardProps) {
  // Um valor inválido trava o botão da tela: o campo com erro não pode ficar escondido.
  const invalid = !!formError(value);
  const expanded = open || invalid;
  const shortcuts = UTILITY_SHORTCUTS.filter((s) => value.shortcuts.includes(s.value));

  return (
    <>
      <Card>
        <ThemedText style={styles.summary}>{matchSummary(value)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {shortcuts.length > 0
            ? `Atalhos: ${shortcuts.map((s) => s.label).join(', ')}`
            : 'Sem atalhos'}
        </ThemedText>
        {note && (
          <ThemedText type="small" themeColor="textSecondary">
            {note}
          </ThemedText>
        )}
        <PrimaryButton
          label={expanded ? 'Recolher regras' : 'Personalizar mesa'}
          icon={expanded ? 'chevron-up' : 'chevron-down'}
          variant="secondary"
          size="medium"
          aria-expanded={expanded}
          disabled={invalid}
          onPress={() => onOpenChange(!open)}
        />
        {onReset && (
          <PrimaryButton
            label="Voltar às regras padrão"
            icon={ACTION_ICONS.restaurar}
            variant="warning"
            size="medium"
            onPress={onReset}
          />
        )}
        {expanded && hint && (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        )}
      </Card>
      {expanded && (
        <MatchConfigForm value={value} onChange={onChange} tableEditor={tableEditor} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  summary: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
  },
});
