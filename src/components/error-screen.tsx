import { router, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { Component, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet } from 'react-native';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useErrorReportingEnabled } from '@/hooks/use-error-reporting';
import { errorCodeOf, reportError, setErrorRoute } from '@/utils/error-reporter';

/** Uma tela falhou (RNF-13): o resto do app continua, e o cabeçalho segue funcionando. */
export class ScreenErrorBoundary extends Component<
  { children: ReactNode },
  { failure: { error: Error } | null }
> {
  state: { failure: { error: Error } | null } = { failure: null };

  static getDerivedStateFromError(error: unknown) {
    return { failure: { error: error instanceof Error ? error : new Error('') } };
  }

  retry = async () => this.setState({ failure: null });

  render() {
    const { failure } = this.state;
    if (!failure) return this.props.children;
    return (
      <ErrorScreen error={failure.error} retry={this.retry} onHome={() => router.dismissTo('/')} />
    );
  }
}

/** O app inteiro falhou (RNF-13): a navegação caiu junto, e só recarregar volta ao início. */
export function AppError(props: ErrorBoundaryProps) {
  return (
    <ErrorScreen
      {...props}
      onHome={Platform.OS === 'web' ? () => window.location.assign('/') : undefined}
    />
  );
}

function ErrorScreen({ error, retry, onHome }: ErrorBoundaryProps & { onHome?: () => void }) {
  const enabled = useErrorReportingEnabled();
  const pathname = usePathname();
  const code = useMemo(() => errorCodeOf(error), [error]);
  useEffect(() => {
    // Este efeito roda antes do da raiz: numa tela que falha ao abrir, a rota ainda seria a anterior.
    setErrorRoute(pathname);
    reportError(error, 'tela');
  }, [error, pathname]);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" style={styles.center}>
          Algo deu errado
        </ThemedText>
        <ThemedText style={styles.center}>
          O que já estava salvo continua no aparelho. Tente de novo.
        </ThemedText>
        <ThemedText type="subtitle" selectable accessibilityLabel={`Código do erro: ${code}`}>
          {code}
        </ThemedText>
        <Notice
          text={
            enabled
              ? 'O erro é enviado para quem faz o app, só com detalhes técnicos, sem nomes nem palavras do jogo.'
              : 'O envio de erros está desligado. Para pedir ajuda, mande este código a quem faz o app.'
          }
        />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Tentar de novo"
          icon={ACTION_ICONS.tentarDeNovo}
          onPress={() => void retry()}
        />
        {onHome && (
          <PrimaryButton
            label="Tela inicial"
            icon={ACTION_ICONS.voltarAoMenu}
            variant="secondary"
            onPress={onHome}
          />
        )}
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
