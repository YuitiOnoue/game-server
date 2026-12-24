import { StyleSheet, View } from 'react-native';

import { MatchConfigForm } from '@/components/match-config-form';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { endValueOf, matchSummary, type MatchForm } from '@/domain/match-form';
import { UTILITY_SHORTCUTS } from '@/domain/preset';
import { useTheme } from '@/hooks/use-theme';

type RulesCardProps = {
  value: MatchForm;
  onChange: (form: MatchForm) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
  note,
  hint,
  onReset,
}: RulesCardProps) {
  const theme = useTheme();
  // Um valor inválido trava o botão da tela: o campo com erro não pode ficar escondido.
  const invalid = endValueOf(value) === null;
  const expanded = open || invalid;
  const shortcuts = UTILITY_SHORTCUTS.filter((s) => value.shortcuts.includes(s.value));

  return (
    <>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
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
          label={expanded ? 'Recolher regras' : 'Ajustar regras'}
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
      </View>
      {expanded && <MatchConfigForm value={value} onChange={onChange} />}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  summary: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
  },
});
