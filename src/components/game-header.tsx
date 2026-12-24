import { router, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { HeaderIconButton } from '@/components/header-icon-button';
import type { ButtonIconName } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';

type Consult = { icon: ButtonIconName; label: string; onPress: () => void };

/** Lado do `IconButton` e espaço do título antes (seta de voltar) e depois dele. */
const ICON_SIZE = 44;
const BACK_SPACE = 56;
/** Na web, o cabeçalho encosta os ícones na borda da tela. No Android e no iOS ele já dá a margem. */
const EDGE_SPACE = Platform.OS === 'web' ? Spacing.three : 0;

/** Consulta das partidas com placar: a evolução por rodada (RF-05.10). */
export const scoreTimeline = (sessionId: number, matchId: number): Consult => ({
  icon: 'chart-line',
  label: 'Ver evolução do placar',
  onPress: () =>
    router.push({
      pathname: '/sessao/[id]/partida-evolucao',
      params: { id: String(sessionId), matchId: String(matchId) },
    }),
});

/**
 * Ícones do cabeçalho de um jogo em andamento (guia de interface, T4): "Desfazer", "Encerrar",
 * em vermelho, e, na ponta, a tela de consulta do jogo, quando existe. O toque em "Desfazer" e
 * em "Encerrar" só pede a confirmação, que é da tela (`UndoDialog` e `ConfirmDialog`).
 *
 * Os ícones somem quando este componente sai da tela, então uma fase que não pode ser encerrada
 * só precisa não montá-lo. Com `Stack.Screen`, o último cabeçalho ficaria valendo.
 */
export function GameHeader({
  undo,
  endLabel = 'Encerrar',
  onEnd,
  consult,
}: {
  /**
   * `label` diz o que será desfeito (ex.: "Desfazer pontos"). Sem nada para desfazer, o ícone
   * fica apagado em vez de sumir, para os outros não mudarem de lugar.
   */
  undo?: { label: string; disabled: boolean; onPress: () => void };
  /** Nome acessível do botão, já que o ícone não tem texto (ex.: "Encerrar partida"). */
  endLabel?: string;
  /** Sem ele, o jogo já acabou e o ícone some. */
  onEnd?: () => void;
  consult?: Consult;
}) {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const icons = [undo, onEnd, consult].filter(Boolean).length;
  // Na web, o cabeçalho reserva lugar para um ícone só: em tela estreita, o título passaria por
  // baixo dos outros. Com a largura certa ele termina em reticências, como no Android e no iOS.
  const titleWidth = Math.max(
    0,
    width - BACK_SPACE - EDGE_SPACE - icons * (ICON_SIZE + Spacing.two),
  );

  useLayoutEffect(() => {
    // O tipo só aceita estilos de fonte, os que valem no Android e no iOS.
    const titleStyle: ViewStyle = { maxWidth: titleWidth };
    navigation.setOptions({
      ...(Platform.OS === 'web' && { headerTitleStyle: titleStyle }),
      headerRight: () => (
        <View style={styles.row}>
          {undo && (
            <HeaderIconButton
              icon={ACTION_ICONS.desfazer}
              accessibilityLabel={undo.label}
              disabled={undo.disabled}
              onPress={undo.onPress}
            />
          )}
          {onEnd && (
            <HeaderIconButton
              icon={ACTION_ICONS.encerrar}
              accessibilityLabel={endLabel}
              tone="danger"
              onPress={onEnd}
            />
          )}
          {consult && (
            <HeaderIconButton
              icon={consult.icon}
              accessibilityLabel={consult.label}
              onPress={consult.onPress}
            />
          )}
        </View>
      ),
    });
  }, [navigation, undo, endLabel, onEnd, consult, titleWidth]);

  useLayoutEffect(
    () => () => navigation.setOptions({ headerRight: undefined, headerTitleStyle: undefined }),
    [navigation],
  );

  return null;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginRight: EDGE_SPACE,
  },
});
