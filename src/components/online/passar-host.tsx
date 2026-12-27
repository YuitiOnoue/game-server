import { useState } from 'react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { hasRunningGame, RUNNING_GAME_TABLES } from '@/db/session-transfer';
import { useDbQuery } from '@/db/use-db-query';
import { aparelhoDe, situacao, type JogadorLobby } from '@/domain/online/lobby';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { salaHost, type AvisoPassagem, type EstadoSalaHost } from '@/utils/sala-host';

const AVISOS: Record<AvisoPassagem, string> = {
  recusou: 'O convidado recusou. Você continua como anfitrião.',
  caiu: 'O convidado saiu ou perdeu a conexão. Você continua como anfitrião.',
  falhou: 'Não deu para trocar de anfitrião. Você continua como anfitrião.',
  partida: 'Encerre a partida para trocar de anfitrião.',
  grande: 'Esta sessão é grande demais para passar pela sala. Você continua como anfitrião.',
};

/** RF-14.15: escolher um convidado conectado para ser o novo host, só entre partidas. */
export function PassarHost({
  sala,
  jogadores,
}: {
  sala: Extract<EstadoSalaHost, { fase: 'aberta' }>;
  jogadores: JogadorLobby[];
}) {
  const db = useDatabase();
  const colorAt = usePlayerPalette();
  const [escolhendo, setEscolhendo] = useState(false);
  const [escolhido, escolher] = useState<number>();
  const emPartida = useDbQuery(
    () => hasRunningGame(db, sala.sessionId),
    RUNNING_GAME_TABLES,
    sala.sessionId,
  );
  const { lobby, passagem, avisoPassagem } = sala;

  if (passagem) {
    const nome = jogadores.find((j) => j.id === passagem.jogador)?.name ?? '';
    return passagem.fase === 'convite' ? (
      <>
        <Notice text={`Esperando ${nome} aceitar o convite.`} />
        <PrimaryButton
          size="medium"
          variant="secondary"
          icon={ACTION_ICONS.cancelar}
          label="Cancelar convite"
          onPress={() => salaHost.cancelarPassagem()}
        />
      </>
    ) : (
      <Notice text={`${nome} está assumindo a sala. Mantenha esta tela aberta.`} />
    );
  }

  const conectados = jogadores.filter((j) => situacao(lobby, j.id) === 'conectado');
  const aparelho =
    escolhido !== undefined && conectados.some((j) => j.id === escolhido)
      ? aparelhoDe(lobby, escolhido)
      : undefined;
  return (
    <>
      {avisoPassagem && (
        <ThemedText themeColor="danger" accessibilityRole="alert">
          {AVISOS[avisoPassagem]}
        </ThemedText>
      )}
      {conectados.length > 0 && (
        <PrimaryButton
          size="medium"
          variant="secondary"
          icon={ACTION_ICONS.passarHost}
          label="Trocar anfitrião"
          disabled={emPartida || sala.conexao !== 'conectada'}
          onPress={() => {
            escolher(conectados.length === 1 ? conectados[0].id : undefined);
            setEscolhendo(true);
          }}
        />
      )}
      {conectados.length > 0 && emPartida && (
        <Notice text="Encerre a partida para trocar de anfitrião." />
      )}
      <ConfirmDialog
        visible={escolhendo}
        title="Trocar anfitrião?"
        message="Se a pessoa aceitar, a sessão, os jogadores e o placar passam para o aparelho dela. Você vira convidado. A cópia daqui não recebe as próximas partidas."
        confirmLabel="Convidar"
        confirmDisabled={!aparelho}
        onConfirm={() => {
          setEscolhendo(false);
          if (aparelho) salaHost.convidarParaHost(aparelho);
        }}
        onCancel={() => setEscolhendo(false)}>
        <SegmentedControl<number>
          label="Quem vai assumir a sala?"
          accessibilityLabel="Quem vai assumir a sala?"
          wrap
          options={conectados.map((j) => ({
            value: j.id,
            label: j.name,
            markerColor: j.cor === undefined ? undefined : colorAt(j.cor),
          }))}
          value={escolhido}
          onChange={escolher}
        />
      </ConfirmDialog>
    </>
  );
}
