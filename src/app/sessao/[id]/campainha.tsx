import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CampainhaLocal } from '@/components/campainha-local';
import { CampainhaHost } from '@/components/online/campainha-host';
import { SegmentedControl } from '@/components/segmented-control';
import { useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { useSalaHost } from '@/hooks/use-sala-host';

type Onde = 'todos' | 'aqui';

/** Campainha: com a sala aberta, no celular de todos (RF-19); sem ela, só neste (RF-17). */
export default function CampainhaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const estado = useSalaHost();
  const sala = estado.fase === 'aberta' && estado.sessionId === sessionId ? estado : null;
  const jogo = useSalaFerramenta(sessionId).sala?.jogo ?? null;
  const [escolha, setEscolha] = useState<Onde>('todos');
  // RF-19.5: com um jogo na sala, a campainha fica neste celular.
  const onde: Onde = sala && !jogo ? escolha : 'aqui';

  const seletor = sala && (
    <SegmentedControl<Onde>
      accessibilityLabel="Onde usar a campainha"
      value={onde}
      onChange={setEscolha}
      options={[
        {
          value: 'todos',
          label: 'Cada um no seu celular',
          disabledReason: jogo ? `Na sala agora: ${jogo}` : undefined,
        },
        { value: 'aqui', label: 'Só neste celular' },
      ]}
    />
  );

  return sala && onde === 'todos' ? (
    <CampainhaHost sessionId={sessionId} sala={sala} seletor={seletor} />
  ) : (
    <CampainhaLocal sessionId={sessionId} seletor={seletor} />
  );
}
