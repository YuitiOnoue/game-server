import * as Sharing from 'expo-sharing';
import type { HostInstance } from 'react-native';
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
  // No Android, o view-shot recebe a medida final em pixels, e só em números inteiros.
  const uri = await captureRef(view, {
    fileName,
    format: 'png',
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  });
  return {
    canShare: true,
    share: () => Sharing.shareAsync(uri, { mimeType: 'image/png' }),
  };
}

export type ImageOptions = { fileName: string; width: number; height: number; scale: number };
