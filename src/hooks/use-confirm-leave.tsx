import { useIsFocused, useNavigation, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Platform } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';

type Options = {
  /** Mensagem do diálogo. */
  message?: string;
};

/**
 * Pergunta "Descartar alterações?" antes de sair de um formulário com mudança
 * não salva, pela seta do topo, pelo voltar do Android ou do navegador (guia de
 * interface, `docs/interface.md`, T3).
 *
 * - `dialog`: o diálogo, para pôr na tela.
 * - `leave(go)`: sai sem perguntar, depois de salvar ou excluir. Chama `go`
 *   (ex.: `() => router.back()`) só depois que a trava sai, senão a própria
 *   saída seria barrada.
 */
export function useConfirmLeave(
  dirty: boolean,
  { message = 'As mudanças feitas nesta tela não foram salvas.' }: Options = {},
): { dialog: ReactElement; leave: (go: () => void) => void } {
  const navigation = useNavigation();
  type LeaveAction = Parameters<typeof navigation.dispatch>[0];
  const isFocused = useIsFocused();
  const pending = useRef<LeaveAction | null>(null);
  const [asking, setAsking] = useState(false);
  const [exit, setExit] = useState<{ go: () => void } | null>(null);

  usePreventRemove(dirty && isFocused && exit === null, ({ data }) => {
    pending.current = data.action;
    setAsking(true);
  });

  // Sai depois que a trava foi desligada, num render seguinte.
  useEffect(() => {
    exit?.go();
  }, [exit]);

  const leave = useCallback((go: () => void) => setExit({ go }), []);

  const dialog = (
    <ConfirmDialog
      visible={asking}
      title="Descartar alterações?"
      message={message}
      confirmLabel="Descartar"
      tone="danger"
      onConfirm={() => {
        setAsking(false);
        const action = pending.current;
        if (!action) return;
        // Na web, o voltar do navegador barrado deixa uma entrada a mais no
        // histórico; voltar pelo próprio histórico mantém os dois alinhados.
        if (Platform.OS === 'web' && action.type === 'RESET') leave(() => window.history.back());
        else leave(() => navigation.dispatch(action));
      }}
      onCancel={() => setAsking(false)}
    />
  );

  return { dialog, leave };
}
