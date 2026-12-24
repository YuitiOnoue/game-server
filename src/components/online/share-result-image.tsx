import { useState } from 'react';
import { Share } from 'react-native';

import { Notice } from '@/components/notice';
import {
  RESULT_IMAGE_SCALE,
  RESULT_IMAGE_WIDTH,
  ResultImage,
  type ResultImageContent,
} from '@/components/online/result-image';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { createImage, type ReadyImage } from '@/utils/share-image';

/**
 * Botão que compartilha o resultado de um jogo online como imagem (FRA-05.4). A imagem é criada ao
 * abrir a tela: o navegador só deixa compartilhar logo depois do toque. Para refazê-la quando o
 * resultado muda, troque a `key`.
 */
export function ShareResultImage({
  content,
  fileName,
  text,
}: {
  content: ResultImageContent;
  fileName: string;
  /** Vai no lugar da imagem se o aparelho não conseguir criá-la. */
  text: string;
}) {
  const [image, setImage] = useState<ReadyImage | 'creating' | 'failed'>('creating');
  const [shareFailed, setShareFailed] = useState(false);

  const share = async () => {
    setShareFailed(false);
    try {
      if (typeof image === 'object') await image.share();
      else await Share.share({ message: text });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setShareFailed(true);
    }
  };

  const download = typeof image === 'object' && !image.canShare;
  return (
    <>
      {image === 'creating' && (
        <ResultImage
          content={content}
          onReady={(view, height) => {
            createImage(view, {
              fileName,
              width: RESULT_IMAGE_WIDTH,
              height,
              scale: RESULT_IMAGE_SCALE,
            }).then(setImage, () => setImage('failed'));
          }}
        />
      )}
      <PrimaryButton
        label={
          image === 'failed'
            ? 'Compartilhar texto'
            : download
              ? 'Baixar imagem'
              : 'Compartilhar imagem'
        }
        icon={download ? ACTION_ICONS.exportar : ACTION_ICONS.compartilhar}
        variant="secondary"
        disabled={image === 'creating'}
        onPress={share}
      />
      {shareFailed && <Notice text="Não deu para compartilhar. Tire um print desta tela." />}
    </>
  );
}
