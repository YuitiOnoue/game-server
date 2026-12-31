import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { TeamColumns } from '@/components/player-pawns';
import { PrimaryButton } from '@/components/primary-button';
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
import type { PlayerColorSlots } from '@/hooks/use-player-colors';

type LastDrawCardProps = {
  sessionId: number;
  draw: { id: number; teams: DrawMember[][] };
  /** Quem está na sessão: quem entrou depois do sorteio aparece em "Sem time". */
  players: readonly { id: number; name: string }[];
  slots: PlayerColorSlots;
  hasActiveMatch: boolean;
};

/**
 * Jogadores e último sorteio num cartão só, um time ao lado do outro (RF-02.9), com o resultado de jogo
 * fora do app (RF-02.10): informar quem venceu, desfazer e atalho para sortear de novo.
 */
export function LastDrawCard({
  sessionId,
  draw,
  players,
  slots,
  hasActiveMatch,
}: LastDrawCardProps) {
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

  const drawn = new Set(draw.teams.flat().map((member) => member.playerId));
  const withoutTeam = players
    .filter(({ id }) => !drawn.has(id))
    .map(({ id, name }) => ({ id, name, slot: slots[id] }));

  const report = (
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
  );

  return (
    <Card>
      <View style={styles.header}>
        <ThemedText type="smallBold">Último sorteio</ThemedText>
        {block === null && !open && !result && report}
      </View>
      <TeamColumns
        teams={[
          ...draw.teams.map((team, index) => ({
            name: teamName(index),
            players: team.map(({ playerId, name }) => ({
              id: playerId,
              name,
              slot: slots[playerId],
            })),
          })),
          ...(withoutTeam.length > 0 ? [{ name: 'Sem time', players: withoutTeam }] : []),
        ]}
      />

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

      {block === null && !open && result && report}

      {block === null && open && (
        <View style={styles.form}>
          <ThemedText type="small" themeColor="textSecondary">
            Quem venceu a partida fora do app?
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
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  result: {
    gap: Spacing.two,
  },
  form: {
    gap: Spacing.two,
  },
});
