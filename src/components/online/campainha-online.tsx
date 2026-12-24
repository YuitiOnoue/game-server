import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { PlayerColors, Spacing } from '@/constants/theme';
import type { TelaCampainha } from '@/domain/online/campainha';
import type { JogadorLobby } from '@/domain/online/lobby';
import type { TimerAlert } from '@/domain/timer';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** RF-19.2: o botão grande e a ordem de quem apertou, no host e em cada convidado. */
export function CampainhaOnline({
  tela,
  alerta,
  apertar,
  semConexao = false,
}: {
  tela: TelaCampainha;
  /** Som e vibração deste aparelho (RF-19.7). */
  alerta: TimerAlert;
  apertar: () => void;
  semConexao?: boolean;
}) {
  const { rodada, ordem, posicao } = tela;
  const venceu = posicao === 1;
  const apertou = posicao !== null;
  const texto = venceu ? 'Você venceu!' : apertou ? `Você foi o ${posicao}º` : 'Aperte!';
  const temVencedor = ordem.length > 0;
  const tocar = useTimerAlert(alerta);
  // Quem abre a tela com a rodada já vencida (ex.: recarregou) não ouve o alerta de novo.
  const tocada = useRef(temVencedor ? rodada : null);
  useEffect(() => {
    if (!temVencedor || tocada.current === rodada) return;
    tocada.current = rodada;
    tocar();
  }, [rodada, temVencedor, tocar]);
  return (
    <View style={styles.tela}>
      <Pressable
        // Rodada nova, botão novo: o dedo que ficou na tela não vale como toque da próxima.
        key={rodada}
        accessibilityRole="button"
        accessibilityLabel={apertou ? texto : 'Apertar a campainha'}
        disabled={apertou || semConexao}
        // Vale ao encostar o dedo. O onPress atende o leitor de tela; a repetição não conta.
        onPressIn={apertar}
        onPress={apertar}
        style={({ pressed }) => [
          styles.botao,
          {
            backgroundColor:
              semConexao || (apertou && !venceu) ? PlayerColors.neutralFill : PlayerColors.fill[0],
          },
          pressed && styles.apertado,
        ]}>
        <MaterialCommunityIcons
          name={venceu ? ACTION_ICONS.vitoria : UTILITY_ICONS.campainha}
          size={72}
          color="white"
          aria-hidden
        />
        <ThemedText type="title" style={styles.rotulo} accessibilityLiveRegion="polite">
          {texto}
        </ThemedText>
      </Pressable>
      {temVencedor ? (
        <>
          <Notice
            tone="success"
            accessibilityLabel={`${ordem[0].name} venceu!`}
            text={
              <>
                <Nome jogador={ordem[0]} /> venceu!
              </>
            }
          />
          {ordem.slice(1).map((jogador, i) => (
            <ThemedText key={jogador.id} accessibilityLabel={`${i + 2}º ${jogador.name}`}>
              {i + 2}º <Nome jogador={jogador} />
            </ThemedText>
          ))}
        </>
      ) : (
        <ThemedText style={styles.centro}>Quem apertar primeiro vence!</ThemedText>
      )}
      <Notice text="Vale a ordem de chegada na sala. Com internet mais lenta, o toque pode chegar depois mesmo tendo sido antes." />
    </View>
  );
}

function Nome({ jogador }: { jogador: JogadorLobby }) {
  const colorAt = usePlayerPalette();
  return (
    <InlinePlayerName
      name={jogador.name}
      color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)}
    />
  );
}

const styles = StyleSheet.create({
  tela: { alignSelf: 'stretch', gap: Spacing.three },
  botao: {
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
    ...(Platform.OS === 'web' && { touchAction: 'none' as const, userSelect: 'none' as const }),
  },
  apertado: { opacity: 0.75 },
  rotulo: { color: 'white', textAlign: 'center' },
  centro: { textAlign: 'center' },
});
