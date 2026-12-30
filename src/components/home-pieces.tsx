import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { HomePiecesColors } from '@/constants/theme';

const PIPS = [true, false, true, false, true, false, true, false, true];

/**
 * Dado e fichas da tela inicial (T1). São `View`s, sem imagem nem biblioteca de desenho, para a
 * abertura continuar leve. Encolhem em tela baixa e somem na muito baixa, para os botões caberem.
 */
export function HomePieces() {
  const { height } = useWindowDimensions();
  if (height < 620) return null;
  const s = height < 780 ? 0.72 : 1;
  const circle = (size: number) => ({ width: size, height: size, borderRadius: size / 2 });

  const chip = (size: number, left: number, top: number, color: string, edge: string) => (
    <View
      style={[
        styles.piece,
        circle(size * s),
        {
          left: left * s,
          top: top * s,
          backgroundColor: color,
          borderBottomColor: edge,
          borderBottomWidth: 8 * s,
        },
      ]}>
      <View style={[styles.ring, circle(size * 0.6 * s), { borderWidth: 5 * s }]} />
    </View>
  );

  return (
    <View
      testID="home-pieces"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 272 * s, height: 172 * s }}>
      <View
        style={[
          styles.piece,
          styles.die,
          {
            left: 8 * s,
            top: 26 * s,
            width: 118 * s,
            height: 118 * s,
            borderRadius: 32 * s,
            borderBottomWidth: 8 * s,
            padding: 16 * s,
          },
        ]}>
        {PIPS.map((filled, i) => (
          <View key={i} style={styles.pipCell}>
            {filled && <View style={[styles.pip, circle(20 * s)]} />}
          </View>
        ))}
      </View>
      {chip(104, 146, 2, HomePiecesColors.chipA, HomePiecesColors.chipAEdge)}
      {chip(84, 188, 84, HomePiecesColors.chipB, HomePiecesColors.chipBEdge)}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderStyle: 'dashed',
    borderColor: HomePiecesColors.die,
  },
  die: {
    backgroundColor: HomePiecesColors.die,
    borderBottomColor: HomePiecesColors.dieEdge,
    transform: [{ rotate: '-12deg' }],
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  pipCell: {
    width: '33.33%',
    height: '33.33%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pip: {
    backgroundColor: HomePiecesColors.pip,
  },
});
