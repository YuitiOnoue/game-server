import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { DurationStepper } from '@/components/duration-stepper';
import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupFooter } from '@/components/setup-screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { lastTop5Config, startTop5 } from '@/db/meu-top-5-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { impostorGames, phraseGames, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  cleanTop5Theme,
  DEFAULT_TOP5_CONFIG,
  MAX_TOP5_THEME_LENGTH,
  MIN_TOP5_PLAYERS,
  TOP5_THEMES,
  type Top5Bonus,
  type Top5Recipient,
} from '@/domain/meu-top-5';
import { inRoom } from '@/domain/online/one-device';
import { useSessionRoom } from '@/hooks/use-session-room';
import { useTheme } from '@/hooks/use-theme';

/** TOP-01: tema, para quem cada um escreve, tempo e pontuação de quem tem a vez. */
export function Top5Setup({
  sessionId,
  onStarted,
}: {
  sessionId: number;
  onStarted: (matchId: number) => void;
}) {
  const db = useDatabase();
  const theme = useTheme();
  const room = useSessionRoom(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const impostor = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get() ?? null,
    [impostorGames],
    sessionId,
  );
  const phrase = useDbQuery(
    () => phraseGameQuery(db, sessionId).get() ?? null,
    [phraseGames],
    sessionId,
  );
  // O tema é novo a cada partida; o resto volta como estava (TOP-01.3).
  const [config, setConfig] = useState(() => ({
    ...DEFAULT_TOP5_CONFIG,
    ...lastTop5Config(db, sessionId),
    theme: '',
  }));

  // FRA-01.4: um jogo online por vez na sala.
  const other = inRoom(impostor?.state.config)
    ? 'Impostor'
    : room && phrase?.roomCode === room.codigo
      ? 'Adivinhe a frase'
      : null;
  // Sem sala ou sem conexão, a tela troca este rodapé (`useRoomAction`).
  const blocked =
    players.length < MIN_TOP5_PLAYERS
      ? `São necessários pelo menos ${MIN_TOP5_PLAYERS} jogadores.`
      : other && `${other} está em andamento. Encerre a partida para começar o Meu top 5.`;

  const start = () => {
    const matchId = startTop5(
      db,
      sessionId,
      players.map((p) => p.id),
      config,
    );
    if (matchId !== null) onStarted(matchId);
  };

  return (
    <>
      <ThemedText>
        Cada um escreve 5 itens sobre o tema e recebe os de outro jogador. Na sua vez, ponha os
        itens em ordem, em segredo. Os outros tentam adivinhar.
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <FieldLabel>Tema</FieldLabel>
        <TextField
          accessibilityLabel="Tema"
          placeholder="Ex.: atividades no fim de semana"
          value={config.theme}
          onChangeText={(text) => setConfig({ ...config, theme: text })}
          maxLength={MAX_TOP5_THEME_LENGTH}
        />
        <SegmentedControl<string>
          label="Exemplos"
          accessibilityLabel="Exemplos de tema"
          wrap
          options={TOP5_THEMES.map((value) => ({ value, label: value }))}
          value={config.theme}
          onChange={(value) => setConfig({ ...config, theme: value })}
        />
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SegmentedControl<Top5Recipient>
          label="Para quem você escreve"
          accessibilityLabel="Para quem você escreve"
          options={[
            {
              value: 'hidden',
              label: 'Surpresa',
              description: 'Ninguém sabe quem vai receber os seus itens.',
            },
            {
              value: 'random',
              label: 'Sorteado',
              description: 'O app sorteia uma pessoa e mostra o nome dela enquanto você escreve.',
            },
            {
              value: 'order',
              label: 'Ordem da sala',
              description: 'Cada um escreve para o próximo da lista e vê o nome dele.',
            },
          ]}
          value={config.recipient ?? 'hidden'}
          onChange={(recipient) => setConfig({ ...config, recipient })}
        />
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <FieldLabel>Tempo de cada vez</FieldLabel>
        <DurationStepper
          value={config.seconds}
          onChange={(seconds) => setConfig({ ...config, seconds })}
          label="tempo de cada vez"
        />
        <SegmentedControl<Top5Bonus>
          label="Pontos de quem ordena"
          accessibilityLabel="Pontos de quem ordena"
          options={[
            {
              value: 'each',
              label: 'Cada acerto',
              description: 'Quem tem a vez ganha 1 ponto por acerto de cada jogador.',
            },
            {
              value: 'all',
              label: 'Só se todos acertarem',
              description: 'Quem tem a vez ganha 1 ponto por posição que todos acertaram.',
            },
          ]}
          value={config.bonus}
          onChange={(bonus) => setConfig({ ...config, bonus })}
        />
      </View>

      <SetupFooter>
        <>
          {blocked && <Notice text={blocked} />}
          <PrimaryButton
            label="Começar Meu top 5"
            icon={ACTION_ICONS.comecar}
            disabled={!!blocked || !cleanTop5Theme(config.theme)}
            onPress={start}
          />
        </>
      </SetupFooter>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
