import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { PlayerColorMark } from '@/components/player-color-mark';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PlayerRowProps = {
  index: number;
  name: string;
  color?: string;
  isFirst: boolean;
  isLast: boolean;
  /** Falso quando a remoção não é permitida (ex.: último jogador da sessão). */
  canRemove?: boolean;
  /** Retorna uma mensagem de erro, ou null se o novo nome foi aceito. */
  onRename: (name: string) => string | null;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
};

/** Linha de jogador com edição do nome, reordenação e remoção (RF-01.2). */
export function PlayerRow({
  index,
  name,
  color,
  isFirst,
  isLast,
  canRemove = true,
  onRename,
  onMoveUp,
  onMoveDown,
  onRemove,
}: PlayerRowProps) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    setDraft(name);
    setError(null);
    setEditing(true);
  };

  const commit = () => {
    const result = onRename(draft);
    if (result) {
      setError(result);
      return;
    }
    setEditing(false);
  };

  const cancel = () => {
    setEditing(false);
    setError(null);
  };

  return (
    <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText themeColor="textSecondary" style={styles.index}>
        {index + 1}
      </ThemedText>
      <PlayerColorMark color={color} />

      {editing ? (
        <View style={styles.editor}>
          <TextField
            value={draft}
            onChangeText={(text) => {
              setDraft(text);
              setError(null);
            }}
            onSubmitEditing={commit}
            autoFocus
            autoCapitalize="words"
            returnKeyType="done"
            invalid={!!error}
            accessibilityLabel={`Editar nome de ${name}`}
          />
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          )}
        </View>
      ) : (
        <Pressable
          style={styles.name}
          onPress={startEditing}
          accessibilityRole="button"
          accessibilityHint="Toque para editar o nome">
          <ThemedText style={styles.nameText} numberOfLines={1}>
            {name}
          </ThemedText>
        </Pressable>
      )}

      <View style={styles.actions}>
        {editing ? (
          <>
            <IconButton icon="✓" accessibilityLabel="Salvar nome" onPress={commit} />
            <IconButton icon="↩" accessibilityLabel="Cancelar edição" onPress={cancel} />
          </>
        ) : (
          <>
            <IconButton
              icon="↑"
              accessibilityLabel={`Mover ${name} para cima`}
              onPress={onMoveUp}
              disabled={isFirst}
            />
            <IconButton
              icon="↓"
              accessibilityLabel={`Mover ${name} para baixo`}
              onPress={onMoveDown}
              disabled={isLast}
            />
            <IconButton
              icon="✕"
              tone="danger"
              accessibilityLabel={`Remover ${name}`}
              onPress={onRemove}
              disabled={!canRemove}
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.field,
  },
  index: {
    width: 24,
    textAlign: 'center',
    fontWeight: 700,
  },
  name: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  nameText: {
    fontSize: 18,
  },
  editor: {
    flex: 1,
    gap: Spacing.one,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
});
