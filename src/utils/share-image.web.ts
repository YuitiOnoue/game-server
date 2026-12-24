import type { HostInstance } from 'react-native';

import { downloadFile } from './web-files';
import type { ImageOptions, ReadyImage } from './share-image';

/** Na web, o html2canvas desenha o componente; ele só é carregado ao criar a primeira imagem. */
export async function createImage(
  view: HostInstance,
  { fileName, scale }: ImageOptions,
): Promise<ReadyImage> {
  const { default: html2canvas } = await import('html2canvas-pro');
  const canvas = await html2canvas(view as unknown as HTMLElement, { scale, logging: false });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('imagem vazia');
  const file = new File([blob], `${fileName}.png`, { type: 'image/png' });
  const data = { files: [file] };
  const canShare = !!navigator.canShare?.(data);
  return {
    canShare,
    share: async () => {
      if (canShare) {
        try {
          return await navigator.share(data);
        } catch (error) {
          // A pessoa fechou o compartilhamento sem escolher um app.
          if (error instanceof Error && error.name === 'AbortError') return;
        }
      }
      downloadFile(file.name, file);
    },
  };
}
