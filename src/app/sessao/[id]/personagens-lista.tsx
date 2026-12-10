import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  characterListsQuery,
  createCharacterList,
  deleteCharacterList,
  getCharacterDrawSettings,
  saveCharacterDrawSettings,
  updateCharacterList,
} from '@/db/characters-repository';
import {
  appendMissingPlayers,
  characterListErrorMessage,
  formatCharacterText,
  lineErrorMessage,
  MAX_LIST_NAME_LENGTH,
  parseCharacterText,
  validateCharacterList,
} from '@/domain/characters';
import { nameKey } from '@/domain/session';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const PLACEHOLDER = 'Yuiti; brimstone, clove, jett\nVitor; 7; jett, sage, omen';

/**
 * Criar ou editar uma lista de personagens (RF-16.1, RF-16.2): uma linha por jogador,
 * com prévia. `faltando` traz jogadores da sessão sem linha, para completar (RF-16.4).
 */
export default function CharacterListScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, listId, faltando } = useLocalSearchParams<{
    id: string;
    listId?: string;
    faltando?: string;
  }>();
  const editingId = listId ? Number(listId) : null;

  // Lido uma vez: o formulário é um rascunho até salvar.
  const [all] = useState(() => characterListsQuery(db).all());
  const existing = all.find((l) => l.id === editingId);
  const [name, setName] = useState(existing?.name ?? '');
  const [text, setText] = useState(() =>
    appendMissingPlayers(
      existing ? formatCharacterText(existing.entries) : '',
      faltando ? faltando.split('\n') : [],
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Sair com mudança não salva pergunta antes (guia de interface, T3; RF-16.1).
  const [initial] = useState(() => JSON.stringify({ name, text }));
  const { dialog: leaveDialog, leave } = useConfirmLeave(
    JSON.stringify({ name, text }) !== initial,
  );

  if (editingId !== null && !existing) {
    return <NotFound message="Lista não encontrada." title="Lista de personagens" />;
  }

  const parsed = parseCharacterText(text);
  const pool = new Set(parsed.entries.flatMap((e) => e.characters.map((c) => nameKey(c))));

  const save = () => {
    const others = all.filter((l) => l.id !== editingId).map((l) => l.name);
    const problem = validateCharacterList(name, parsed, others);
    if (problem) return setError(characterListErrorMessage[problem]);
    const input = { name, entries: parsed.entries };
    // A lista nova passa a ser a escolhida no sorteio desta sessão.
    if (editingId === null) {
      const sessionId = Number(id);
      const created = createCharacterList(db, input);
      saveCharacterDrawSettings(db, sessionId, {
        ...getCharacterDrawSettings(db, sessionId),
        listId: created,
      });
    } else updateCharacterList(db, editingId, input);
    leave(() => router.back());
  };

  const share = async () => {
    try {
      await Share.share({ message: formatCharacterText(parsed.entries) });
    } catch {
      setError('Não deu para abrir o compartilhamento. Copie o texto da caixa.');
    }
  };

  const remove = () => {
    setConfirmDelete(false);
    if (editingId !== null) deleteCharacterList(db, editingId);
    leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: existing ? 'Editar lista' : 'Nova lista' }} />
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Nome da lista</ThemedText>
            <TextField
              value={name}
              onChangeText={(value) => {
                setError(null);
                setName(value);
              }}
              placeholder="Ex.: Valorant"
              maxLength={MAX_LIST_NAME_LENGTH}
              accessibilityLabel="Nome da lista"
            />
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Personagens de cada jogador</ThemedText>
            <Notice text='Uma linha por jogador: "Nome; personagem1, personagem2". Nível opcional de 1 a 10 para o sorteio de times ranqueado: "Nome; 7; personagem1, …".' />
            <TextField
              value={text}
              onChangeText={(value) => {
                setError(null);
                setText(value);
              }}
              placeholder={PLACEHOLDER}
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              accessibilityLabel="Personagens de cada jogador"
              style={styles.textArea}
            />
          </View>

          <View style={styles.section} accessibilityLabel="Prévia da lista">
            <ThemedText type="smallBold">
              {`Prévia: ${plural(parsed.entries.length, 'jogador', 'jogadores')} · ${plural(pool.size, 'personagem', 'personagens')}`}
            </ThemedText>
            {parsed.entries.map((entry) => (
              <ThemedText key={entry.name} type="small">
                {`${entry.name}${entry.level != null ? ` (nível ${entry.level})` : ''}: ${plural(entry.characters.length, 'personagem', 'personagens')}`}
              </ThemedText>
            ))}
            {parsed.errors.map(({ line, error: lineError }) => (
              <ThemedText key={line} type="small" style={{ color: theme.danger }}>
                {`Linha ${line}: ${lineErrorMessage[lineError]}`}
              </ThemedText>
            ))}
          </View>

          {existing && (
            <>
              <PrimaryButton
                label="Compartilhar"
                icon={ACTION_ICONS.compartilhar}
                variant="secondary"
                onPress={share}
              />
              <PrimaryButton
                label="Excluir lista"
                icon={ACTION_ICONS.excluir}
                variant="danger"
                onPress={() => setConfirmDelete(true)}
              />
            </>
          )}
        </ScrollView>

        <ScreenFooter>
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <PrimaryButton
            label={existing ? 'Salvar' : 'Criar lista'}
            icon={existing ? ACTION_ICONS.salvar : ACTION_ICONS.criar}
            onPress={save}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>

      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir lista?"
        message={`A lista "${existing?.name ?? ''}" sai de todas as sessões. Os sorteios já feitos continuam aparecendo.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
      {leaveDialog}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  textArea: {
    minHeight: 220,
    paddingVertical: Spacing.two,
  },
});
