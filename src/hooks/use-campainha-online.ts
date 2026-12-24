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
 * RF-19: enquanto o host está na campainha online, todos os aparelhos ligados a um jogador a
 * mostram. A rodada vive só nesta tela. `ligada` é falso sem sala aberta ou com outro jogo online
 * em andamento.
 */
export function useCampainhaOnline(
  sessionId: number,
  hostId: number | null,
  jogadores: JogadorLobby[],
  ligada: boolean,
): { tela: TelaCampainha | null; apertar: () => void; zerar: () => void } {
  const [estado, jogar] = useReducer(jogarCampainha, null, () => novaCampainha(Date.now()));

  useEffect(() => {
    if (!ligada) return;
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
  }, [estado, jogadores, ligada, sessionId]);

  // Separado do efeito acima: entre uma mudança e outra, o convidado não pode voltar para a espera.
  useEffect(() => {
    if (!ligada) return;
    return () => salaHost.definirJogo(sessionId, null, CHAVE);
  }, [ligada, sessionId]);

  const tela = useMemo(
    () => (hostId === null ? null : telaCampainha(estado, hostId, jogadores)),
    [estado, hostId, jogadores],
  );
  return {
    tela,
    apertar: () => salaHost.enviarComoHost(mensagemCampainha(estado.rodada)),
    zerar: () => jogar({ tipo: 'zerar' }),
  };
}
