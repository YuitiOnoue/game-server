import { qseHistoryEntry } from './history';
import { playedQse } from './player-stats';
import {
  createQse,
  markQseGuessed,
  passQseTurn,
  startQseTurns,
  type QseFinish,
  type QseState,
} from './quem-sou-eu';
import { qseResultRows, type QseResultRow } from './qse-result';
import { playerStrengths, qseNotes, rankedGames, type RankingEntry } from './ranking';
import { buildSessionSummary } from './summary';

const names = ['Ana', 'Bia', 'Caio', 'Davi', 'Eva'];
const characters = ['Batman', 'Shrek', 'Saci', 'Elsa', 'Hulk'];

/** Joga com `count` jogadores: cada passo é um acerto ou uma vez passada. */
function play(count: number, moves: ('acertou' | 'passou')[], finish?: QseFinish): QseState {
  const players = names.slice(0, count).map((name, i) => ({ id: i + 1, name }));
  const start = createQse({ players, source: 'dicionario', turnSeconds: null, finish, characters });
  return moves.reduce(
    (state, move) => (move === 'acertou' ? markQseGuessed(state) : passQseTurn(state)),
    startQseTurns(start),
  );
}

const rowsOf = (state: QseState) => qseResultRows(state) as QseResultRow[];
const at = new Date(2026, 11, 24, 20, 0);

describe('resultado do Quem sou eu? (QSE-05.4)', () => {
  // Bia acerta, depois Ana; Caio sobra.
  const ultimo = play(3, ['passou', 'acertou', 'passou', 'acertou']);
  // Ana, Bia e Caio acertam; Davi e Eva não.
  const podio = play(5, ['acertou', 'acertou', 'acertou', 'passou', 'passou'], 'podio');

  it('só existe quando o jogo chega ao fim', () => {
    expect(qseResultRows(play(3, ['acertou']))).toBeNull();
    expect(rowsOf(ultimo).map((r) => [r.name, r.position])).toEqual([
      ['Bia', 1],
      ['Ana', 2],
      ['Caio', 3],
    ]);
  });

  it('no histórico, vence o 1º lugar e a colocação traz os personagens (RF-09.6)', () => {
    expect(qseHistoryEntry({ id: 7, sessionId: 1, at }, rowsOf(ultimo))).toMatchObject({
      key: 'qse-7',
      game: 'Quem sou eu?',
      result: 'Bia venceu',
      details: ['1º Bia (Shrek) · 2º Ana (Batman) · 3º Caio (Saci)'],
      participantIds: [2, 1, 3],
      participants: ['Bia', 'Ana', 'Caio'],
    });
    expect(qseHistoryEntry({ id: 8, sessionId: 1, at }, rowsOf(podio)).details).toEqual([
      '1º Ana (Batman) · 2º Bia (Shrek) · 3º Caio (Saci) · Davi (Elsa, não acertou) · Eva (Hulk, não acertou)',
    ]);
  });

  it('dá as notas do ranking pela posição; quem não acertou divide a seguinte (RF-02.3.1)', () => {
    expect([...qseNotes(rowsOf(ultimo))]).toEqual([
      [2, { wins: 100, position: 100, points: 100 }],
      [1, { wins: 0, position: 50, points: 50 }],
      [3, { wins: 0, position: 0, points: 0 }],
    ]);
    const notes = qseNotes(rowsOf(podio));
    expect([1, 2, 3, 4, 5].map((id) => notes.get(id)?.position)).toEqual([100, 75, 50, 25, 25]);
  });

  it('entra no ranking com o nome do jogo (RF-02.3.2)', () => {
    const entries: RankingEntry[] = [{ kind: 'qse', placement: rowsOf(ultimo) }];
    const [game] = rankedGames(entries);
    expect(game).toMatchObject({ label: 'Quem sou eu?', count: 1 });
    const strengths = playerStrengths(entries, game.key, [1, 2, 3]);
    expect(strengths[2]).toBeGreaterThan(strengths[1]);
    expect(strengths[1]).toBeGreaterThan(strengths[3]);
  });

  it('entra no resumo da sessão, com uma vitória para o 1º lugar (RF-01.8)', () => {
    const summary = buildSessionSummary([{ qse: rowsOf(ultimo) }], { 1: 'Ana', 2: 'Beatriz' });
    expect(summary.matches).toMatchObject([
      {
        text: 'Quem sou eu?: Beatriz venceu',
        placement: '1º Beatriz (Shrek) · 2º Ana (Batman) · 3º Caio (Saci)',
        finished: true,
      },
    ]);
    expect(summary.standings).toEqual([{ playerId: 2, name: 'Beatriz', wins: 1, draws: 0 }]);
  });

  it('conta nas estatísticas do perfil (RF-18.6)', () => {
    expect(playedQse(rowsOf(ultimo))).toEqual({
      game: 'Quem sou eu?',
      participants: [2, 1, 3],
      leaders: [2],
      draw: false,
    });
  });
});
