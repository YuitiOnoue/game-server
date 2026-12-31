import { useCallback, useEffect, useState } from 'react';

import { InAppNotice } from '@/components/in-app-notice';
import { ACTION_ICONS } from '@/constants/icons';
import { claimWebUpdateNotice, useWebUpdateAvailable } from '@/hooks/use-web-app';

/** RF-15.8: mostrar somente em telas seguras, uma vez por versão pronta nesta abertura. */
export function WebUpdateBanner({
  onUpdate,
  actionLabel = 'Instalar nova versão',
}: {
  onUpdate: () => void;
  actionLabel?: string;
}) {
  const available = useWebUpdateAvailable();
  const [visible, setVisible] = useState(false);
  const dismiss = useCallback(() => setVisible(false), []);

  useEffect(() => {
    if (!available) setVisible(false);
    else if (claimWebUpdateNotice()) setVisible(true);
  }, [available]);

  if (!available || !visible) return null;
  return (
    <InAppNotice
      title="Nova versão disponível!"
      message="A atualização está pronta."
      action={{ label: actionLabel, icon: ACTION_ICONS.atualizar, onPress: onUpdate }}
      onDismiss={dismiss}
    />
  );
}
