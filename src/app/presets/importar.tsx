import { router } from 'expo-router';

import { useDatabase } from '@/components/database-provider';
import { QrReader } from '@/components/qr-reader';
import { importPreset, readPresetShare } from '@/db/presets-repository';

/** RF-10.7: importa o preset lido e abre o editor para conferência. */
export default function ImportPresetScreen() {
  const db = useDatabase();
  return (
    <QrReader
      prompt="Aponte a câmera para o QR code do preset no outro aparelho."
      invalidMessage="Esse QR code não é de um preset do Auxiliar de Jogos."
      decode={readPresetShare}
      onRead={({ name, config }) => {
        const imported = importPreset(db, name, config);
        router.replace({ pathname: '/presets/[id]', params: { id: String(imported.id) } });
      }}
      onCancel={() => router.back()}
    />
  );
}
