import * as Sharing from 'expo-sharing';
import { PixelRatio, Platform, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Imagem pronta, só neste aparelho até a pessoa compartilhar. */
export type ReadyImage = {
  /** `false`: o aparelho não compartilha imagens, e `share` só baixa o arquivo. */
  canShare: boolean;
  share: () => Promise<void>;
};

/** Tira a imagem de um componente de `width` x `height`, ampliada `scale` vezes. */
export async function createImage(
  view: HostInstance,
  { fileName, width, height, scale }: ImageOptions,
): Promise<ReadyImage> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('compartilhamento indisponível');
  // O view-shot recebe a medida final em pixels no Android. No iOS ela é em pontos, e ele multiplica
  // pela escala da tela.
  const points = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  const uri = await captureRef(view, {
    fileName,
    format: 'png',
    width: Math.round(width * scale) / points,
    height: Math.round(height * scale) / points,
  });
  return {
    canShare: true,
    share: () => Sharing.shareAsync(uri, { mimeType: 'image/png' }),
  };
}

export type ImageOptions = { fileName: string; width: number; height: number; scale: number };
