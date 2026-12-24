/**
 * Registro de erros do app (RNF-13): um Durable Object só, que agrupa os erros pelo código.
 *
 * Não guarda o endereço de rede: o feedback conta por um código embaralhado, que muda todo dia. Os limites valem para um envio
 * de má-fé também: erro repetido só soma, e o que passa do limite do dia é descartado.
 *
 * O feedback (RF-20) fica no mesmo objeto, em outra tabela e com contagem própria: uma classe nova
 * pediria outra migração no wrangler.jsonc, e a Cloudflare não volta para uma versão anterior a ela.
 */
import { DurableObject } from 'cloudflare:workers';

import { countReport, type DayCount } from '../src/domain/error-limits';
import type { ErrorReport } from '../src/domain/error-report';
import type { Feedback } from '../src/domain/feedback';
import {
  addToNetwork,
  networkIsFull,
  networkOf,
  type NetworkCount,
} from '../src/domain/feedback-limits';

const MS_DIA = 24 * 60 * 60 * 1000;
/** Um erro some depois desse tempo sem se repetir. */
export const DIAS_GUARDADO = 90;
export const MAX_ERROS = 500;
/** O feedback pode ter o contato da pessoa: some depois desse tempo (a tela de envio diz o prazo). */
export const DIAS_FEEDBACK = 180;
export const MAX_FEEDBACKS = 500;

export type ErroGuardado = ErrorReport & { primeira: number; ultima: number; vezes: number };
export type ListaDeErros = { erros: ErroGuardado[]; descartadosHoje: number };

export type FeedbackGuardado = Feedback & { id: number; quando: number };
export type ListaDeFeedback = { feedbacks: FeedbackGuardado[]; descartadosHoje: number };

const CHAVE_CONTAGEM = 'contagem';
const CHAVE_CONTAGEM_FEEDBACK = 'contagem-feedback';
const CHAVE_REDES = 'redes-feedback';

export class RegistroErros extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS erros (
        codigo TEXT PRIMARY KEY,
        primeira INTEGER NOT NULL,
        ultima INTEGER NOT NULL,
        vezes INTEGER NOT NULL,
        relato TEXT NOT NULL
      )`,
    );
    ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS feedbacks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quando INTEGER NOT NULL,
        feedback TEXT NOT NULL
      )`,
    );
  }

  /** Soma um erro já conhecido ou guarda um novo, dentro dos limites do dia. */
  async guardar(relato: ErrorReport): Promise<void> {
    const agora = Date.now();
    const sql = this.ctx.storage.sql;
    const conhecido =
      sql.exec('SELECT 1 FROM erros WHERE codigo = ?', relato.code).toArray().length > 0;
    const { accepted, next } = countReport(
      this.contagem(CHAVE_CONTAGEM),
      Math.floor(agora / MS_DIA),
      conhecido,
    );
    if (next) this.ctx.storage.kv.put(CHAVE_CONTAGEM, next);
    if (!accepted) return;

    if (conhecido) {
      // O relato mais novo fica: mostra o aparelho e a tela da última vez.
      sql.exec(
        'UPDATE erros SET ultima = ?, vezes = vezes + 1, relato = ? WHERE codigo = ?',
        agora,
        JSON.stringify(relato),
        relato.code,
      );
    } else {
      sql.exec(
        'INSERT INTO erros (codigo, primeira, ultima, vezes, relato) VALUES (?, ?, ?, 1, ?)',
        relato.code,
        agora,
        agora,
        JSON.stringify(relato),
      );
      sql.exec(
        `DELETE FROM erros WHERE codigo NOT IN
          (SELECT codigo FROM erros ORDER BY ultima DESC, rowid DESC LIMIT ?)`,
        MAX_ERROS,
      );
    }
    await this.agendarLimpeza(agora);
  }

  async listar(): Promise<ListaDeErros> {
    const erros = this.ctx.storage.sql
      .exec<{ primeira: number; ultima: number; vezes: number; relato: string }>(
        'SELECT primeira, ultima, vezes, relato FROM erros ORDER BY ultima DESC',
      )
      .toArray()
      .map(({ relato, ...resto }) => ({ ...(JSON.parse(relato) as ErrorReport), ...resto }));
    return { erros, descartadosHoje: this.descartadosHoje(CHAVE_CONTAGEM) };
  }

  async apagar(codigo: string): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM erros WHERE codigo = ?', codigo);
  }

  /**
   * Guarda um feedback. `false` quando o limite do dia acabou, da rede ou de todos: a pessoa
   * precisa saber. Sem `endereco` (testes locais), só vale o limite de todos.
   */
  async guardarFeedback(feedback: Feedback, endereco: string | null): Promise<boolean> {
    const agora = Date.now();
    const dia = Math.floor(agora / MS_DIA);
    const sql = this.ctx.storage.sql;
    const rede = endereco === null ? null : await this.codigoDaRede(endereco, dia);
    // Lida depois do código, que é assíncrono: daqui até gravar, nenhum outro envio entra no meio.
    const redes = this.redesDoDia(dia);
    // Antes do limite de todos: quem já passou do próprio não gasta o dos outros.
    if (rede !== null && networkIsFull(redes, rede)) return false;
    const { accepted, next } = countReport(this.contagem(CHAVE_CONTAGEM_FEEDBACK), dia, false);
    if (next) this.ctx.storage.kv.put(CHAVE_CONTAGEM_FEEDBACK, next);
    if (!accepted) return false;
    if (rede !== null) this.ctx.storage.kv.put(CHAVE_REDES, addToNetwork(redes, rede));
    sql.exec(
      'INSERT INTO feedbacks (quando, feedback) VALUES (?, ?)',
      agora,
      JSON.stringify(feedback),
    );
    sql.exec(
      'DELETE FROM feedbacks WHERE id NOT IN (SELECT id FROM feedbacks ORDER BY id DESC LIMIT ?)',
      MAX_FEEDBACKS,
    );
    await this.agendarLimpeza(agora);
    return true;
  }

  async listarFeedback(): Promise<ListaDeFeedback> {
    const feedbacks = this.ctx.storage.sql
      .exec<{
        id: number;
        quando: number;
        feedback: string;
      }>('SELECT id, quando, feedback FROM feedbacks ORDER BY id DESC')
      .toArray()
      .map(({ feedback, ...resto }) => ({ ...(JSON.parse(feedback) as Feedback), ...resto }));
    return { feedbacks, descartadosHoje: this.descartadosHoje(CHAVE_CONTAGEM_FEEDBACK) };
  }

  async apagarFeedback(id: string): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM feedbacks WHERE id = ?', Number(id));
  }

  /** Uma vez por dia, enquanto houver algo guardado, apaga o que passou do prazo. */
  async alarm(): Promise<void> {
    const agora = Date.now();
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM erros WHERE ultima < ?', agora - DIAS_GUARDADO * MS_DIA);
    sql.exec('DELETE FROM feedbacks WHERE quando < ?', agora - DIAS_FEEDBACK * MS_DIA);
    const redes = this.ctx.storage.kv.get<NetworkCount>(CHAVE_REDES);
    const redesDeHoje = redes?.day === Math.floor(agora / MS_DIA);
    if (redes && !redesDeHoje) this.ctx.storage.kv.delete(CHAVE_REDES);
    const resta = sql.exec(
      'SELECT 1 WHERE EXISTS (SELECT 1 FROM erros) OR EXISTS (SELECT 1 FROM feedbacks)',
    );
    if (redesDeHoje || resta.toArray().length > 0) {
      await this.ctx.storage.setAlarm(agora + MS_DIA);
    }
  }

  private async agendarLimpeza(agora: number): Promise<void> {
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(agora + MS_DIA);
    }
  }

  /** A contagem por rede de hoje. A primeira do dia sorteia outro sal e apaga a de ontem. */
  private redesDoDia(dia: number): NetworkCount {
    const salva = this.ctx.storage.kv.get<NetworkCount>(CHAVE_REDES);
    if (salva?.day === dia) return salva;
    const nova = { day: dia, salt: crypto.randomUUID(), counts: {} };
    this.ctx.storage.kv.put(CHAVE_REDES, nova);
    return nova;
  }

  private async codigoDaRede(endereco: string, dia: number): Promise<string> {
    const texto = `${this.redesDoDia(dia).salt} ${networkOf(endereco)}`;
    const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(resumo), (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
  }

  private contagem(chave: string): DayCount | undefined {
    return this.ctx.storage.kv.get<DayCount>(chave);
  }

  private descartadosHoje(chave: string): number {
    const contagem = this.contagem(chave);
    return contagem?.day === Math.floor(Date.now() / MS_DIA) ? contagem.dropped : 0;
  }
}
