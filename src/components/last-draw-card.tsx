import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { TeamList } from '@/components/team-list';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import {
  registerExternalResult,
  resultForDrawQuery,
  undoExternalResult,
} from '@/db/external-results-repository';
import { externalResults } from '@/db/schema';
import type { DrawMember } from '@/db/teams-repository';
import { useDbQuery } from '@/db/use-db-query';
import { gameLabel, outcomeText, registerBlock, selectableTeams } from '@/domain/external-result';
import { teamName } from '@/domain/teams';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type LastDrawCardProps = {
  sessionId: number;
  draw: { id: number; teams: DrawMember[][] };
  playerColors: PlayerColorMap;
  hasActiveMatch: boolean;
};

/**
 * Card do último sorteio no menu principal (RF-02.9), com o resultado de jogo
 * fora do app (RF-02.10): informar quem venceu, desfazer e atalho para sortear de novo.
 */
export function LastDrawCard({ sessionId, draw, playerColors, hasActiveMatch }: LastDrawCardProps) {
  const theme = useTheme();
  const db = useDatabase();
  const [open, setOpen] = useState(false);
  const submitted = useRef(false);
  const [gameName, setGameName] = useState('');
  const [askRedraw, setAskRedraw] = useState(false);

  const result = useDbQuery(
    () => resultForDrawQuery(db, draw.id).get() ?? null,
    [externalResults],
    draw.id,
  );
  const block = registerBlock({ hasDraw: true, hasActiveMatch });

  const register = (winnerTeam: number | null) => {
    // RF-02.10: aceite só um toque até o formulário ser aberto de novo.
    if (submitted.current) return;
    submitted.current = true;
    const res = registerExternalResult(db, sessionId, { gameName, winnerTeam });
    setOpen(false);
    setGameName('');
    if (res.ok) setAskRedraw(true);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">Último sorteio</ThemedText>
      <TeamList teams={draw.teams} playerColors={playerColors} variant="compact" />

      {result && (
        <View style={styles.result}>
          <Notice
            tone="success"
            text={`${gameLabel(result)}: ${outcomeText(result)}`}
            accessibilityLabel={`Resultado: ${gameLabel(result)}, ${outcomeText(result)}`}
          />
          <PrimaryButton
            icon={ACTION_ICONS.desfazer}
            label="Desfazer resultado"
            variant="secondary"
            size="medium"
            onPress={() => undoExternalResult(db, sessionId)}
          />
        </View>
      )}

      {block === 'activeMatch' && (
        <Notice text="Há uma partida em andamento: o vencedor sai do placar dela." />
      )}

      {block === null && !open && (
        <PrimaryButton
          icon={ACTION_ICONS.vitoria}
          label={result ? 'Informar novo resultado' : 'Informar resultado'}
          variant="secondary"
          size="medium"
          onPress={() => {
            submitted.current = false;
            setOpen(true);
          }}
        />
      )}

      {block === null && open && (
        <View style={styles.form}>
          <ThemedText type="small" themeColor="textSecondary">
            Quem venceu o jogo jogado fora do app?
          </ThemedText>
          <TextField
            value={gameName}
            onChangeText={setGameName}
            placeholder="Nome do jogo (opcional)"
            accessibilityLabel="Nome do jogo"
            maxLength={40}
          />
          {selectableTeams(draw.teams).map((index) => (
            <PrimaryButton
              icon={ACTION_ICONS.vitoria}
              key={index}
              label={`${teamName(index)} venceu`}
              size="medium"
              onPress={() => register(index)}
            />
          ))}
          <PrimaryButton
            icon={ACTION_ICONS.empate}
            label="Empate"
            size="medium"
            onPress={() => register(null)}
          />
          <PrimaryButton
            icon={ACTION_ICONS.cancelar}
            label="Cancelar"
            variant="secondary"
            size="medium"
            onPress={() => {
              setOpen(false);
              setGameName('');
            }}
          />
        </View>
      )}

      <ConfirmDialog
        visible={askRedraw}
        title="Sortear novos times?"
        message="A configuração e as restrições do último sorteio já vêm preenchidas."
        confirmLabel="Sortear"
        cancelLabel="Agora não"
        onConfirm={() => {
          setAskRedraw(false);
          router.push({ pathname: '/sessao/[id]/sortear', params: { id: String(sessionId) } });
        }}
        onCancel={() => setAskRedraw(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  result: {
    gap: Spacing.two,
  },
  form: {
    gap: Spacing.two,
  },
});
