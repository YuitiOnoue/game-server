import Constants from 'expo-constants';

import { getDatabase, type Database } from '@/db/client';
import { importSession, NewerSessionError } from '@/db/session-transfer';
import { lobbyPlayers } from '@/db/sessions-repository';
import { hasAnySession, setSetting, WHATS_NEW_SEEN_VERSION } from '@/db/settings-repository';
import { claimTab, clearPausedTab, retryWhileFileBusy } from '@/db/single-tab';
import { lerPacote } from '@/domain/online/passar-host';
import { BYTES_CHAVE, chaveDeBytes } from '@/domain/online/protocolo';

import { salaHost } from './sala-host';

/**
 * O navegador do convidado vira o host (RF-14.15). É o único momento em que a página do
 * convidado abre o banco (RF-14.3), depois de a pessoa aceitar.
 */

/** Erro com a frase para a tela. */
export class AssumirError extends Error {}

/** Espera por outra aba que ainda está fechando. */
const ESPERA_ABA_MS = 1500;
const ESPERA_SALA_MS = 10_000;

/** Abre o banco antes de pedir a sessão, para recusar cedo onde nada ficaria salvo. */
export async function abrirBancoDoHost(): Promise<Database> {
  if (!(await claimTab(ESPERA_ABA_MS).catch(() => true))) {
    throw new AssumirError(
      'O app está aberto em outra aba deste navegador. Feche a outra aba e tente de novo.',
    );
  }
  try {
    // Sem o banco só na memória (RF-15.13): a sessão sumiria ao recarregar a página.
    const db = await retryWhileFileBusy(getDatabase);
    clearPausedTab();
    return db;
  } catch {
    throw new AssumirError('Este navegador não deixa salvar a sessão. Escolham outro aparelho.');
  }
}

/** Grava a sessão recebida e conecta como host. Devolve o id da sessão neste aparelho. */
export async function assumirHost(db: Database, codigo: string, texto: string): Promise<number> {
  const pacote = lerPacote(texto);
  if (!pacote || salaHost.getSnapshot().fase !== 'fechada') {
    throw new AssumirError('Não deu para receber a sessão. Peça ao host para tentar de novo.');
  }
  // RNF-10: quem nunca usou o app aqui não vê as novidades ao abrir a tela inicial depois.
  const versao = Constants.expoConfig?.version;
  const primeiroUso = !hasAnySession(db);
  let gravada: ReturnType<typeof importSession>;
  try {
    gravada = importSession(db, pacote.sessao);
  } catch (erro) {
    throw new AssumirError(
      erro instanceof NewerSessionError
        ? 'O host usa uma versão mais nova do app. Recarregue esta página e tente de novo.'
        : 'Não deu para gravar a sessão. Peça ao host para tentar de novo.',
    );
  }
  if (primeiroUso && versao) setSetting(db, WHATS_NEW_SEEN_VERSION, versao);
  const { sessionId, playerId } = gravada;
  salaHost.assumir(
    db,
    {
      sessionId,
      hostId: playerId(pacote.hostId),
      codigo,
      chaveAnterior: pacote.chave,
      chave: chaveDeBytes(crypto.getRandomValues(new Uint8Array(BYTES_CHAVE))),
      ligacoes: Object.fromEntries(
        Object.entries(pacote.ligacoes).map(([aparelho, id]) => [aparelho, playerId(id)]),
      ),
    },
    lobbyPlayers(db, sessionId),
  );
  await conectada();
  return sessionId;
}

/** Espera a sala confirmar; sem resposta, a tela da sala mostra que está tentando. */
function conectada(): Promise<void> {
  return new Promise((resolve) => {
    const conferir = () => {
      const sala = salaHost.getSnapshot();
      if (sala.fase === 'aberta' && sala.conexao !== 'conectada') return;
      clearTimeout(prazo);
      parar();
      resolve();
    };
    const parar = salaHost.subscribe(conferir);
    const prazo = setTimeout(() => {
      parar();
      resolve();
    }, ESPERA_SALA_MS);
    conferir();
  });
}
