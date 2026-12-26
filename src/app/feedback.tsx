import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { MAX_FEEDBACK_CONTACT, MAX_FEEDBACK_TEXT } from '@/domain/feedback';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';
import { sendFeedback, type FeedbackResult } from '@/utils/send-feedback';

const ERRORS: Record<Exclude<FeedbackResult, 'enviado'>, string> = {
  falha: 'Não deu para enviar. Confira a internet e tente de novo: seu texto continua aqui.',
  limite: 'Chegaram mensagens demais. Tente de novo mais tarde: seu texto continua aqui.',
};

/** Enviar feedback (RF-20): texto livre e contato opcional para quem faz o app. */
export default function FeedbackScreen() {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<FeedbackResult | null>(null);
  const sent = result === 'enviado';
  const { dialog: leaveDialog } = useConfirmLeave(
    !sent && (text.trim() !== '' || contact.trim() !== ''),
    { message: 'O que você escreveu não foi enviado.' },
  );

  const send = async () => {
    setSending(true);
    setResult(null);
    setResult(await sendFeedback(text, contact));
    setSending(false);
  };

  if (sent) {
    return (
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Notice tone="success" text="Feedback enviado. Obrigado!" />
          {contact.trim() !== '' && (
            <ThemedText>Se precisar, falamos com você pelo contato informado.</ThemedText>
          )}
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            icon={ACTION_ICONS.voltarAoMenu}
            label="Tela inicial"
            onPress={() => router.dismissTo('/')}
          />
        </ScreenFooter>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Sua mensagem</FieldLabel>
            <TextField
              value={text}
              onChangeText={setText}
              editable={!sending}
              multiline
              textAlignVertical="top"
              autoCapitalize="sentences"
              placeholder="Uma ideia, um problema ou o que você achou do app"
              maxLength={MAX_FEEDBACK_TEXT}
              accessibilityLabel="Sua mensagem"
              style={styles.textArea}
            />
          </View>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Contato (opcional)</FieldLabel>
            <TextField
              value={contact}
              onChangeText={setContact}
              editable={!sending}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="E-mail ou telefone"
              maxLength={MAX_FEEDBACK_CONTACT}
              accessibilityLabel="Contato (opcional)"
            />
            <ThemedText type="small" themeColor="textSecondary">
              Só se você quiser uma resposta.
            </ThemedText>
          </View>

          <Notice text="Vão junto a versão do app e o sistema do aparelho ou navegador. Nada das suas sessões é enviado, e a mensagem é apagada depois de 180 dias." />
        </ScrollView>
        <ScreenFooter>
          {result && (
            <ThemedText style={{ color: theme.danger }} accessibilityRole="alert">
              {ERRORS[result]}
            </ThemedText>
          )}
          <PrimaryButton
            icon={ACTION_ICONS.enviar}
            label={sending ? 'Enviando…' : 'Enviar'}
            disabled={sending || text.trim() === ''}
            onPress={() => void send()}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>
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
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  textArea: {
    minHeight: 160,
    paddingVertical: Spacing.two,
  },
});
