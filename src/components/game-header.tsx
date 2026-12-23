import { router, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { HeaderIconButton } from '@/components/header-icon-button';
import type { ButtonIconName } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';

type Consult = { icon: ButtonIconName; label: string; onPress: () => void };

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
 * Ícones do cabeçalho de um jogo em andamento (guia de interface, T4): "Encerrar", em vermelho,
 * e, na ponta, a tela de consulta do jogo, quando existe. O toque em "Encerrar" só pede a
 * confirmação, que é da tela.
 *
 * Os ícones somem quando este componente sai da tela, então uma fase que não pode ser encerrada
 * só precisa não montá-lo. Com `Stack.Screen`, o último cabeçalho ficaria valendo.
 */
export function GameHeader({
  endLabel = 'Encerrar',
  onEnd,
  consult,
}: {
  /** Nome acessível do botão, já que o ícone não tem texto (ex.: "Encerrar partida"). */
  endLabel?: string;
  /** Sem ele, o jogo já acabou e o ícone some. */
  onEnd?: () => void;
  consult?: Consult;
}) {
  const navigation = useNavigation();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.row}>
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
  }, [navigation, endLabel, onEnd, consult]);

  useLayoutEffect(() => () => navigation.setOptions({ headerRight: undefined }), [navigation]);

  return null;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
