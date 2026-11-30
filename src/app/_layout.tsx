import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="sessao/nova" options={{ title: 'Nova sessão' }} />
        <Stack.Screen name="sessoes" options={{ title: 'Sessões abertas' }} />
        <Stack.Screen name="arquivadas" options={{ title: 'Sessões arquivadas' }} />
      </Stack>
    </ThemeProvider>
  );
}
