import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type PassPhoneProps = {
  name: string;
  own?: boolean;
  fallback?: boolean;
  color?: string;
  /** Linha opcional abaixo do nome, ex.: "Só o mestre pode ver". */
  note?: string;
  onReveal: () => void;
};

/**
 * Tela "Passe o celular para Fulano" com deslizar para revelar (RF-03.6, IMP-02.2).
 * O nome fica em destaque, legível à distância (IMP-09.3).
 */
export function PassPhone({ name, color, note, onReveal, own, fallback }: PassPhoneProps) {
  return (
    <View style={styles.container}>
      <ThemedText themeColor="textSecondary">
        {own ? 'Sua vez' : fallback ? 'Vire o celular para' : 'Passe o celular para'}
      </ThemedText>
      <View style={styles.markedName}>
        <PlayerColorMark color={color} />
        <ThemedText type="title" style={styles.name} accessibilityRole="header">
          {name}
        </ThemedText>
      </View>
      {note && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {note}
        </ThemedText>
      )}
      <View style={styles.swipe}>
        <SwipeToReveal onReveal={onReveal} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  markedName: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  name: {
    flexShrink: 1,
    textAlign: 'center',
  },
  center: {
    textAlign: 'center',
  },
  swipe: {
    width: '100%',
    marginTop: Spacing.four,
  },
});
