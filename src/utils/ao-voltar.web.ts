/**
 * Chama `voltou` quando a página volta a aparecer, descongela ou recupera a rede (RF-14.9).
 * Devolve como parar. Cada navegador avisa a volta de um jeito, e uma mesma volta pode disparar
 * mais de um evento: `voltou` precisa aceitar repetição.
 */
export function aoVoltar(voltou: () => void): () => void {
  const visivel = () => {
    if (document.visibilityState === 'visible') voltou();
  };
  document.addEventListener('visibilitychange', visivel);
  document.addEventListener('resume', visivel);
  window.addEventListener('pageshow', visivel);
  window.addEventListener('online', voltou);
  return () => {
    document.removeEventListener('visibilitychange', visivel);
    document.removeEventListener('resume', visivel);
    window.removeEventListener('pageshow', visivel);
    window.removeEventListener('online', voltou);
  };
}
