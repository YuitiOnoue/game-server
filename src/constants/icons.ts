import type { ButtonIconName } from '@/components/primary-button';
import type { UtilityShortcut } from '@/domain/preset';

/**
 * Ícone de cada utilitário (RNF-06): o mesmo no menu da sessão e nos atalhos
 * da partida.
 */
export const UTILITY_ICONS: Record<UtilityShortcut, ButtonIconName> = {
  dados: 'dice-multiple',
  roleta: 'chart-pie',
  timer: 'timer-outline',
  contadores: 'counter',
  dedos: 'gesture-tap',
  palavras: 'card-text-outline',
  campainha: 'bell-ring-outline',
};

/**
 * Ícone de cada ação que se repete pelo app (guia de interface, `docs/interface.md`):
 * a mesma ação usa sempre o mesmo ícone, em qualquer tela.
 */
export const ACTION_ICONS = {
  comecar: 'play-circle-outline',
  confirmar: 'check',
  salvar: 'content-save-outline',
  criar: 'plus',
  excluir: 'delete-outline',
  duplicar: 'content-copy',
  juntar: 'call-merge',
  zerar: 'eraser',
  desfazer: 'undo',
  encerrar: 'flag-checkered',
  repetir: 'replay',
  /** Voltar às regras padrão (RF-10.16). */
  restaurar: 'restore',
  tentarDeNovo: 'refresh',
  usarAqui: 'open-in-app',
  vitoria: 'trophy-outline',
  empate: 'handshake-outline',
  semVencedor: 'close-circle-outline',
  compartilhar: 'share-variant',
  qrCode: 'qrcode',
  lerQrCode: 'qrcode-scan',
  voltarAoMenu: 'arrow-left',
  cancelar: 'close',
  configurar: 'cog-outline',
  atualizar: 'update',
  exportar: 'download',
  importar: 'upload',
  enviar: 'send',
  salaOnline: 'access-point',
  /** Partida offline: tudo neste celular (RF-10.14). */
  partidaOffline: 'cellphone',
  /** Passar o host da sala online para outro aparelho (RF-14.15). */
  passarHost: 'account-switch',
  /** Pedir a um convidado da sala online que role os dados ou gire a roleta (RF-06.17). */
  pedirAJogador: 'account-arrow-right-outline',
  /** Copiar o link de convite da sala online (RF-14.2). */
  copiar: 'content-copy',
  /** Mostrar neste celular o que ia para o aparelho de um jogador da sala online (IMP-10). */
  mostrarNesteCelular: 'cellphone',
} as const satisfies Record<string, ButtonIconName>;
