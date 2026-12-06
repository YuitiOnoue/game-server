import { create } from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';

type QrCodeProps = {
  value: string;
  size: number;
  accessibilityLabel: string;
  /** Correção de erros: `L` cabe mais texto (RF-08.9); `M` é o padrão. */
  errorCorrectionLevel?: 'L' | 'M';
};

/** Margem em módulos ao redor do código (a "zona quieta" que os leitores pedem). */
const QUIET_ZONE = 2;

/**
 * QR code desenhado em SVG (RF-10.7, RF-08.9). Preto no branco mesmo no tema escuro,
 * para a câmera ler bem.
 */
export function QrCode({
  value,
  size,
  accessibilityLabel,
  errorCorrectionLevel = 'M',
}: QrCodeProps) {
  const { modules } = create(value, { errorCorrectionLevel });
  const count = modules.size;
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (modules.get(row, col)) path += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
    }
  }
  const total = count + QUIET_ZONE * 2;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}>
      <Rect width={total} height={total} fill="#FFFFFF" />
      <Path d={path} fill="#000000" />
    </Svg>
  );
}
