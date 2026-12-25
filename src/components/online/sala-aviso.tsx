import { ThemedText } from '@/components/themed-text';
import type { SalaFerramenta } from '@/hooks/use-ferramenta-online';

/** Na tela de uma ferramenta do host: diz se os convidados a acompanham. Nada sem sala aberta. */
export function SalaAviso({ sala }: { sala: SalaFerramenta | null }) {
  if (!sala) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      {sala.ocupada
        ? 'Tem um jogo na sala online. Esta tela aparece só neste celular.'
        : 'Os convidados da sala online acompanham esta tela.'}
    </ThemedText>
  );
}
