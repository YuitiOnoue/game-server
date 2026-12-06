import { router } from 'expo-router';

/**
 * Abre a partida de Impostor que acabou de começar. Por baixo fica o menu da sessão, para onde
 * a partida volta (IMP-01.8): as telas de configuração e de palavras saem da pilha.
 */
export function openImpostorGame(sessionId: number, gameId: number) {
  const params = { id: String(sessionId) };
  router.dismissTo({ pathname: '/sessao/[id]', params });
  router.push({
    pathname: '/sessao/[id]/impostor-partida',
    params: { ...params, gameId: String(gameId) },
  });
}
