import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useWebUpdateProtection } from '@/hooks/use-web-app';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { normalizarCodigo } from '@/domain/online/protocolo';

/** Entrar na sala online digitando o código (RF-14.3), sem o QR code. */
export default function EntrarNaSalaScreen() {
  const [texto, setTexto] = useState('');
  useWebUpdateProtection(texto.length > 0);
  const codigo = normalizarCodigo(texto);
  const entrar = () => {
    if (codigo) router.push({ pathname: '/s/[codigo]', params: { codigo } });
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <View style={styles.content}>
          <ThemedText>Digite o código que aparece no celular de quem abriu a sala.</ThemedText>
          <TextField
            accessibilityLabel="Código da sala"
            placeholder="Código de 5 caracteres"
            value={texto}
            onChangeText={setTexto}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            onSubmitEditing={entrar}
          />
        </View>
        <ScreenFooter>
          <PrimaryButton
            icon={ACTION_ICONS.salaOnline}
            label="Entrar"
            disabled={!codigo}
            onPress={entrar}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>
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
    flex: 1,
  },
});
