import { useEffect, useMemo, useReducer } from 'react';

import {
  jogarCampainha,
  lerMensagemCampainha,
  mensagemCampainha,
  novaCampainha,
  telaCampainha,
  type TelaCampainha,
} from '@/domain/online/campainha';
import type { JogadorLobby } from '@/domain/online/lobby';
import { salaHost } from '@/utils/sala-host';

const CHAVE = 'campainha';

/**
 * RF-19: enquanto o host está em "Cada um no seu celular", todos os aparelhos ligados a um jogador
 * mostram a campainha. A rodada vive só nesta tela.
 */
export function useCampainhaOnline(
  sessionId: number,
  hostId: number,
  jogadores: JogadorLobby[],
): { tela: TelaCampainha | null; apertar: () => void; zerar: () => void } {
  const [estado, jogar] = useReducer(jogarCampainha, null, () => novaCampainha(Date.now()));

  useEffect(() => {
    salaHost.definirJogo(
      sessionId,
      {
        prioritario: true,
        telaDe: (jogador) => telaCampainha(estado, jogador, jogadores),
        aoReceber: (jogador, dados) => {
          const toque = lerMensagemCampainha(dados);
          if (toque) jogar({ tipo: 'apertar', jogador, rodada: toque.rodada });
        },
      },
      CHAVE,
    );
  }, [estado, jogadores, sessionId]);

  // Separado do efeito acima: entre uma mudança e outra, o convidado não pode voltar para a espera.
  useEffect(() => () => salaHost.definirJogo(sessionId, null, CHAVE), [sessionId]);

  const tela = useMemo(() => telaCampainha(estado, hostId, jogadores), [estado, hostId, jogadores]);
  return {
    tela,
    apertar: () => salaHost.enviarComoHost(mensagemCampainha(estado.rodada)),
    zerar: () => jogar({ tipo: 'zerar' }),
  };
}
