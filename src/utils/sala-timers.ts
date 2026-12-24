// RF-14.9: espera exponencial nas quedas e ping depois de a sala confirmar a conexão.
const ESPERAS = [1000, 2000, 4000, 8000, 15000] as const;
const INTERVALO_PING = 25_000;
/** Ao voltar para o app, tempo para a sala responder antes de trocar a conexão. */
const PRAZO_PONG = 3000;
/** O mesmo para uma conexão que ainda estava abrindo: a rede lenta precisa de mais tempo. */
const PRAZO_ABRIR = 10_000;

export class SalaTimers {
  private tentativa = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;
  private prova: ReturnType<typeof setTimeout> | null = null;

  agendarReconexao(conectar: () => void): void {
    if (this.retry != null) return;
    const espera = ESPERAS[this.tentativa];
    this.tentativa = Math.min(this.tentativa + 1, ESPERAS.length - 1);
    this.retry = setTimeout(() => {
      this.retry = null;
      conectar();
    }, espera);
  }

  cancelarReconexao(): void {
    if (this.retry != null) clearTimeout(this.retry);
    this.retry = null;
  }

  /**
   * A espera só volta ao começo quando a conexão dura até o primeiro ping: se a sala aceita e
   * derruba em seguida, o app não fica reconectando a cada segundo.
   */
  confirmouConexao(enviarPing: () => void): void {
    this.desconectou();
    this.ping = setInterval(() => {
      this.tentativa = 0;
      enviarPing();
    }, INTERVALO_PING);
  }

  /**
   * Confere se a conexão ainda funciona: depois de um tempo em segundo plano, ela pode parecer
   * aberta sem estar. Sem resposta no prazo, chama `trocar`. Repetir durante a espera não muda nada.
   */
  conferir(ws: WebSocket, ping: string, trocar: () => void): void {
    if (this.prova != null) return;
    const aberta = ws.readyState === WebSocket.OPEN;
    if (aberta) ws.send(ping);
    this.prova = setTimeout(
      () => {
        this.prova = null;
        trocar();
      },
      aberta ? PRAZO_PONG : PRAZO_ABRIR,
    );
  }

  /** Chegou qualquer mensagem: a conexão funciona. */
  respondeu(): void {
    if (this.prova != null) clearTimeout(this.prova);
    this.prova = null;
  }

  desconectou(): void {
    this.cancelarReconexao();
    this.respondeu();
    if (this.ping != null) clearInterval(this.ping);
    this.ping = null;
  }

  reiniciar(): void {
    this.desconectou();
    this.tentativa = 0;
  }
}
