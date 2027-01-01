import { useCallback } from 'react';

import { InAppNotice } from '@/components/in-app-notice';
import { ACTION_ICONS } from '@/constants/icons';
import { dismissWebUpdateNotice, useWebUpdateBusy, useWebUpdateNotice } from '@/hooks/use-web-app';

/** RF-15.8: o aviso pertence à versão, não à montagem de uma tela. */
export function WebUpdateBanner({ onUpdate }: { onUpdate?: () => void }) {
  const id = useWebUpdateNotice();
  const busy = useWebUpdateBusy();
  const dismiss = useCallback(() => dismissWebUpdateNotice(id), [id]);

  if (!id) return null;
  const action =
    onUpdate && !busy
      ? { label: 'Atualizar', icon: ACTION_ICONS.atualizar, onPress: onUpdate }
      : undefined;
  return (
    <InAppNotice
      key={id}
      title="Nova versão disponível!"
      message="A atualização está pronta."
      action={action}
      onDismiss={dismiss}
    />
  );
}
