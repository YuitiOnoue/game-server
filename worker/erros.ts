/**
 * Registro de erros do app (RNF-13): um Durable Object só, que agrupa os erros pelo código.
 *
 * Não guarda endereço de rede nem nada que identifique a pessoa. Os limites valem para um envio
 * de má-fé também: erro repetido só soma, e o que passa do limite do dia é descartado.
 */
import { DurableObject } from 'cloudflare:workers';

import { countReport, type DayCount } from '../src/domain/error-limits';
import type { ErrorReport } from '../src/domain/error-report';

const MS_DIA = 24 * 60 * 60 * 1000;
/** Um erro some depois desse tempo sem se repetir. */
export const DIAS_GUARDADO = 90;
export const MAX_ERROS = 500;

export type ErroGuardado = ErrorReport & { primeira: number; ultima: number; vezes: number };
export type ListaDeErros = { erros: ErroGuardado[]; descartadosHoje: number };

const CHAVE_CONTAGEM = 'contagem';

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
  }

  /** Soma um erro já conhecido ou guarda um novo, dentro dos limites do dia. */
  async guardar(relato: ErrorReport): Promise<void> {
    const agora = Date.now();
    const sql = this.ctx.storage.sql;
    const conhecido =
      sql.exec('SELECT 1 FROM erros WHERE codigo = ?', relato.code).toArray().length > 0;
    const { accepted, next } = countReport(this.contagem(), Math.floor(agora / MS_DIA), conhecido);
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
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(agora + MS_DIA);
    }
  }

  async listar(): Promise<ListaDeErros> {
    const erros = this.ctx.storage.sql
      .exec<{ primeira: number; ultima: number; vezes: number; relato: string }>(
        'SELECT primeira, ultima, vezes, relato FROM erros ORDER BY ultima DESC',
      )
      .toArray()
      .map(({ relato, ...resto }) => ({ ...(JSON.parse(relato) as ErrorReport), ...resto }));
    const contagem = this.contagem();
    const hoje = Math.floor(Date.now() / MS_DIA);
    return { erros, descartadosHoje: contagem?.day === hoje ? contagem.dropped : 0 };
  }

  async apagar(codigo: string): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM erros WHERE codigo = ?', codigo);
  }

  /** Uma vez por dia, enquanto houver erros, apaga os que passaram do prazo. */
  async alarm(): Promise<void> {
    const agora = Date.now();
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM erros WHERE ultima < ?', agora - DIAS_GUARDADO * MS_DIA);
    if (sql.exec('SELECT 1 FROM erros LIMIT 1').toArray().length > 0) {
      await this.ctx.storage.setAlarm(agora + MS_DIA);
    }
  }

  private contagem(): DayCount | undefined {
    return this.ctx.storage.kv.get<DayCount>(CHAVE_CONTAGEM);
  }
}
