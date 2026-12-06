import Svg, { Polyline } from 'react-native-svg';

/** Ícone de gráfico de linha (evolução do placar, RF-05.10). */
export function ChartIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polyline
        points="3,3 3,21 21,21"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="6,16 11,10 14,13 20,6"
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
