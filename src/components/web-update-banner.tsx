import { useCallback } from 'react';

import { InAppNotice } from '@/components/in-app-notice';
import { ACTION_ICONS } from '@/constants/icons';
import {
  dismissWebUpdateNotice,
  useWebUpdateApplying,
  useWebUpdateCheckStatus,
  useWebUpdateNotice,
} from '@/hooks/use-web-app';

/** RF-15.8: o aviso pertence à versão, não à montagem de uma tela. */
export function WebUpdateBanner({
  onUpdate,
  top,
}: {
  onUpdate?: () => void;
  top?: number;
}) {
  const id = useWebUpdateNotice();
  const status = useWebUpdateCheckStatus();
  const applying = useWebUpdateApplying();
  const dismiss = useCallback(() => dismissWebUpdateNotice(id), [id]);

  if (!id) return null;
  const action =
    onUpdate && !applying && status !== 'checking' && status !== 'preparing'
      ? { label: 'Atualizar', icon: ACTION_ICONS.atualizar, onPress: onUpdate }
      : undefined;
  return (
    <InAppNotice
      key={id}
      title="Nova versão disponível!"
      message="A atualização está pronta."
      action={action}
      top={top}
      onDismiss={dismiss}
    />
  );
}
