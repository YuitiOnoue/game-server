import {
  DarkTheme,
  DefaultTheme,
  Link,
  Stack,
  ThemeProvider,
  router,
  usePathname,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  DatabaseProvider,
  useDatabase,
  useTemporaryDatabase,
} from '@/components/database-provider';
import { WebUpdateBanner } from '@/components/web-update-banner';
import { ScreenErrorBoundary } from '@/components/error-screen';
import { SessionRouteGuard } from '@/components/session-route-guard';
import { ThemePreferenceProvider } from '@/components/theme-preference-provider';
import { DEV_CHANGELOG } from '@/constants/changelog';
import { Colors, Fonts } from '@/constants/theme';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme, useIsHydrated } from '@/hooks/use-color-scheme';
import { useEsperaOnline } from '@/hooks/use-espera-online';
import { useImpostorOnline } from '@/hooks/use-impostor-online';
import { usePalavrasVezOnline } from '@/hooks/use-palavras-vez-online';
import { usePhraseGameOnline } from '@/hooks/use-phrase-game-online';
import { useProibidaOnline } from '@/hooks/use-proibida-online';
import { useOrdemSecretaOnline } from '@/hooks/use-ordem-secreta-online';
import { useStopOnline } from '@/hooks/use-stop-online';
import { useTop5Online } from '@/hooks/use-top5-online';
import { useMostLikelyOnline } from '@/hooks/use-most-likely-online';
import { useFuncoesOnline } from '@/hooks/use-funcoes-online';
import { useQseOnline } from '@/hooks/use-qse-online';
import { applyWebUpdate, registerWebApp, useWebUpdateProtection } from '@/hooks/use-web-app';
import { isSafeHostUpdateRoute } from '@/domain/web-update';
import { loadAppFont } from '@/utils/load-font';
import { setErrorRoute, startErrorReporting } from '@/utils/error-reporter';

// Falha fora das telas, como ao montar o app: mostra o código do erro (RNF-13).
export { AppError as ErrorBoundary } from '@/components/error-screen';

// Antes de tudo, para pegar também os erros da abertura (RNF-13).
startErrorReporting();

// Letra do app (RNF-11).
loadAppFont();

// Versão web instalável e offline (RF-15.4, RF-15.5).
registerWebApp();

/** Letra do cabeçalho: o título usa o peso `medium` no Android e o `bold` no iPhone e na web. */
const NAVIGATION_FONTS = {
  regular: { fontFamily: Fonts.app, fontWeight: '500' },
  medium: { fontFamily: Fonts.app, fontWeight: '600' },
  bold: { fontFamily: Fonts.app, fontWeight: '600' },
  heavy: { fontFamily: Fonts.app, fontWeight: '600' },
} as const;

/** Tema da navegação (cabeçalho, fundo) com as cores e a letra do app (RNF-11). */
const NAVIGATION_THEMES = {
  light: {
    ...DefaultTheme,
    fonts: NAVIGATION_FONTS,
    colors: {
      ...DefaultTheme.colors,
      primary: Colors.light.accent,
      background: Colors.light.background,
      card: Colors.light.background,
      text: Colors.light.text,
    },
  },
  dark: {
    ...DarkTheme,
    fonts: NAVIGATION_FONTS,
    colors: {
      ...DarkTheme.colors,
      primary: Colors.dark.accent,
      background: Colors.dark.background,
      card: Colors.dark.background,
      text: Colors.dark.text,
    },
  },
};

/** Páginas do convidado do modo online (RF-14.3): `/s` e `/s/<código>`. */
function ehRotaDeConvidado(pathname: string): boolean {
  return pathname === '/s' || pathname.startsWith('/s/');
}

export default function RootLayout() {
  const pathname = usePathname();
  const hydrated = useIsHydrated();
  useEffect(() => setErrorRoute(pathname), [pathname]);
  // O convidado não abre o banco do navegador: entra mais rápido, não disputa o banco com outra
  // aba (RF-15.12) e evita o problema do Safari com o banco (versao-web.md). Como as outras
  // telas, só aparece depois de a página ficar pronta para toque (o HTML do servidor não reage).
  if (ehRotaDeConvidado(pathname)) {
    return hydrated ? <Navigation /> : <ThemedView style={styles.loading} />;
  }
  return (
    <DatabaseProvider>
      <ThemePreferenceProvider>
        <HostNavigation />
      </ThemePreferenceProvider>
    </DatabaseProvider>
  );
}

function HostNavigation() {
  const db = useDatabase();
  const pathname = usePathname();
  useWebUpdateProtection(!isSafeHostUpdateRoute(pathname));
  useEsperaOnline(db);
  useQseOnline(db);
  useFuncoesOnline(db);
  usePhraseGameOnline(db);
  useImpostorOnline(db);
  useTop5Online(db);
  useMostLikelyOnline(db);
  useProibidaOnline(db);
  useStopOnline(db);
  useOrdemSecretaOnline(db);
  usePalavrasVezOnline(db);
  return <Navigation />;
}

/** Navegação nas cores do tema escolhido (RNF-11). */
function Navigation() {
  const colorScheme = useColorScheme();
  const pathname = usePathname();
  return (
    <ThemeProvider value={NAVIGATION_THEMES[colorScheme]}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {DEV_CHANGELOG && (
        <Link href="/novidades" style={styles.devBanner}>
          {`DEV · ${DEV_CHANGELOG.commit.slice(0, 7)} · Novidades`}
        </Link>
      )}
      <Stack
        screenOptions={{ headerShadowVisible: false }}
        screenLayout={({ route, children }) => {
          if (!route.name.startsWith('sessao/[id]/') || route.name === 'sessao/[id]/index') {
            return (
              <ScreenErrorBoundary>
                {['novidades', 'sessoes', 'arquivadas/index'].includes(route.name) ? (
                  <HostUpdateScreen
                    active={pathname === '/' + route.name.replace('/index', '')}
                    novidades={route.name === 'novidades'}>
                    {children}
                  </HostUpdateScreen>
                ) : (
                  children
                )}
              </ScreenErrorBoundary>
            );
          }
          return (
            <SessionRouteGuard id={(route.params as { id?: unknown } | undefined)?.id}>
              <ScreenErrorBoundary>{children}</ScreenErrorBoundary>
            </SessionRouteGuard>
          );
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="ajustes" options={{ title: 'Ajustes' }} />
        <Stack.Screen name="sessao/nova" options={{ title: 'Nova sessão' }} />
        <Stack.Screen name="sessao/[id]/index" options={{ title: 'Sessão' }} />
        <Stack.Screen name="sessao/[id]/jogadores" options={{ title: 'Jogadores' }} />
        <Stack.Screen name="sessao/[id]/sortear" options={{ title: 'Sortear times' }} />
        <Stack.Screen name="sessao/[id]/personagens" options={{ title: 'Sortear personagens' }} />
        <Stack.Screen
          name="sessao/[id]/personagens-lista"
          options={{ title: 'Lista de personagens' }}
        />
        <Stack.Screen name="sessao/[id]/times" options={{ title: 'Times' }} />
        <Stack.Screen name="sessao/[id]/dados" options={{ title: 'Dados e moeda' }} />
        <Stack.Screen name="sessao/[id]/jogada" options={{ title: 'Resultado' }} />
        <Stack.Screen
          name="sessao/[id]/historico"
          // Dados e roleta têm históricos separados (RF-06.11); o título vem já certo, sem piscar.
          options={({ route }) => ({
            title:
              (route.params as { tipo?: string } | undefined)?.tipo === 'roleta'
                ? 'Histórico da roleta'
                : 'Histórico de dados',
          })}
        />
        <Stack.Screen name="sessao/[id]/dado" options={{ title: 'Dado personalizado' }} />
        <Stack.Screen name="sessao/[id]/roleta" options={{ title: 'Roleta' }} />
        <Stack.Screen name="sessao/[id]/roleta-lista" options={{ title: 'Lista da roleta' }} />
        <Stack.Screen name="sessao/[id]/timer" options={{ title: 'Timer' }} />
        <Stack.Screen name="sessao/[id]/contadores" options={{ title: 'Contadores' }} />
        <Stack.Screen name="sessao/[id]/contador" options={{ title: 'Contador' }} />
        <Stack.Screen name="sessao/[id]/dedos" options={{ title: 'Dedos na tela' }} />
        <Stack.Screen name="sessao/[id]/campainha" options={{ title: 'Campainha' }} />
        <Stack.Screen name="sessao/[id]/funcoes" options={{ title: 'Funções secretas' }} />
        <Stack.Screen name="sessao/[id]/stop" options={{ title: 'Stop' }} />
        <Stack.Screen name="sessao/[id]/meu-top-5" options={{ title: 'Meu top 5' }} />
        <Stack.Screen
          name="sessao/[id]/quem-e-mais-provavel"
          options={{ title: 'Quem é mais provável?' }}
        />
        <Stack.Screen
          name="sessao/[id]/perguntas-provaveis"
          options={{ title: 'Banco de perguntas' }}
        />
        <Stack.Screen name="sessao/[id]/editar-pergunta-provavel" options={{ title: 'Pergunta' }} />
        <Stack.Screen name="sessao/[id]/palavras" options={{ title: 'Palavras' }} />
        <Stack.Screen name="sessao/[id]/palavra-proibida" options={{ title: 'Palavra proibida' }} />
        <Stack.Screen name="sessao/[id]/mimica" options={{ title: 'Mímica' }} />
        <Stack.Screen name="sessao/[id]/sala" options={{ title: 'Sala online' }} />
        <Stack.Screen name="s/index" options={{ title: 'Entrar na sala' }} />
        <Stack.Screen name="s/[codigo]" options={{ title: 'Sala online' }} />
        <Stack.Screen
          name="sessao/[id]/partida-nova"
          options={({ route }) => ({
            title:
              (route.params as { modo?: string } | undefined)?.modo === 'online'
                ? 'Partida online'
                : 'Partida offline',
          })}
        />
        <Stack.Screen name="sessao/[id]/adivinhe-a-frase" options={{ title: 'Adivinhe a frase' }} />
        <Stack.Screen
          name="sessao/[id]/adivinhe-a-frase-perolas"
          options={{ title: 'Pérolas da partida' }}
        />
        <Stack.Screen name="sessao/[id]/partida" options={{ title: 'Partida' }} />
        <Stack.Screen
          name="sessao/[id]/partida-evolucao"
          options={{ title: 'Evolução do placar' }}
        />
        <Stack.Screen name="sessao/[id]/impostor" options={{ title: 'Placar do Impostor' }} />
        <Stack.Screen name="sessao/[id]/impostor-palavra" options={{ title: 'Palavra secreta' }} />
        <Stack.Screen
          name="sessao/[id]/impostor-palavras"
          options={{ title: 'Rodada de palavras' }}
        />
        <Stack.Screen name="sessao/[id]/impostor-partida" options={{ title: 'Impostor' }} />
        <Stack.Screen name="sessao/[id]/fodinha" options={{ title: 'Fodinha' }} />
        <Stack.Screen name="sessao/[id]/fodinha-rodadas" options={{ title: 'Rodadas' }} />
        <Stack.Screen name="sessao/[id]/partidas" options={{ title: 'Histórico de partidas' }} />
        <Stack.Screen name="sessoes" options={{ title: 'Sessões abertas' }} />
        <Stack.Screen name="novidades" options={{ title: 'Novidades' }} />
        <Stack.Screen name="copia-de-seguranca" options={{ title: 'Cópia de segurança' }} />
        <Stack.Screen name="feedback" options={{ title: 'Enviar feedback' }} />
        <Stack.Screen name="presets/index" options={{ title: 'Presets' }} />
        <Stack.Screen name="presets/[id]" options={{ title: 'Preset' }} />
        <Stack.Screen name="presets/qr" options={{ title: 'Compartilhar preset' }} />
        <Stack.Screen name="presets/importar" options={{ title: 'Importar preset' }} />
        <Stack.Screen name="perfis/index" options={{ title: 'Perfis' }} />
        <Stack.Screen name="perfis/[id]" options={{ title: 'Perfil' }} />
        <Stack.Screen name="perfis/juntar/[id]" options={{ title: 'Juntar perfis' }} />
        <Stack.Screen name="dicionario/index" options={{ title: 'Dicionário' }} />
        <Stack.Screen name="dicionario/categoria" options={{ title: 'Categoria' }} />
        <Stack.Screen name="dicionario/adicionar" options={{ title: 'Adicionar palavras' }} />
        <Stack.Screen name="dicionario/palavra" options={{ title: 'Palavra' }} />
        <Stack.Screen name="dicionario/compartilhar" options={{ title: 'Compartilhar' }} />
        <Stack.Screen name="dicionario/qr" options={{ title: 'QR code' }} />
        <Stack.Screen name="dicionario/ler-qr" options={{ title: 'Ler QR code' }} />
        <Stack.Screen
          name="sessao/[id]/partida-ajustes"
          options={{ title: 'Ajustes da partida' }}
        />
        <Stack.Screen name="arquivadas/index" options={{ title: 'Sessões arquivadas' }} />
        <Stack.Screen name="arquivadas/[id]" options={{ title: 'Sessão arquivada' }} />
      </Stack>
    </ThemeProvider>
  );
}

function HostUpdateScreen({
  children,
  active,
  novidades,
}: {
  children: ReactNode;
  active: boolean;
  novidades: boolean;
}) {
  const temporary = useTemporaryDatabase();
  return (
    <View style={styles.loading}>
      {children}
      {active && (
        <WebUpdateBanner
          onUpdate={
            novidades && temporary
              ? undefined
              : () => {
                  // Novidades mostra a confirmação da aba temporária e o motivo, se não atualizar.
                  if (!novidades) router.push('/novidades');
                  if (!temporary) applyWebUpdate();
                }
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
  },
  devBanner: {
    backgroundColor: '#ffcd44',
    color: '#171717',
    fontFamily: Fonts.app,
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 20,
    paddingVertical: 12,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
});
