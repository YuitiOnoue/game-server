import { router } from 'expo-router';

import { QrReader } from '@/components/qr-reader';
import { parseQrShare } from '@/domain/dictionary';

/** RF-08.9: volta para Adicionar palavras com o texto lido para conferir antes de salvar. */
export default function DictionaryReadQrScreen() {
  return (
    <QrReader
      prompt="Aponte a câmera para o QR code da categoria no outro aparelho."
      invalidMessage="Esse QR code não é de uma categoria do dicionário."
      decode={parseQrShare}
      onRead={(_, text) =>
        router.dismissTo({ pathname: '/dicionario/adicionar', params: { texto: text } })
      }
      onCancel={() => router.back()}
    />
  );
}
