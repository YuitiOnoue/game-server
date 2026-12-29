import { confirmReveal, createGame, DEFAULT_IMPOSTOR_CONFIG } from '../impostor';
import { createMatch, matchParticipantIds } from '../match';
import { DEFAULT_MATCH_CONFIG } from '../preset';
import { seededRandom } from '../random';
import { cardExample } from '../table';
import { andamentoDe, lerAndamento, textosDaEspera } from './espera';

const rnd = seededRandom(3);

function partida(oneDevice?: true) {
  const created = createGame({
    config: {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'master',
      masterId: 1,
      ...(oneDevice && { oneDevice }),
    },
    players: [1, 2, 3, 4],
    word: { text: 'Praia', hint: 'Verão', authorId: null },
    random: rnd,
  });
  if (!created.ok) throw new Error(created.error);
  return created.game;
}

describe('o que a espera do convidado diz (RF-14.14, IMP-10.5)', () => {
  it('na distribuição, conta quem já viu; o mestre só acompanha', () => {
    const game = confirmReveal(partida(), rnd, 2);
    expect(andamentoDe(2, game, [])).toEqual({ tipo: 'papel', viu: true, vistos: 1, total: 3 });
    expect(andamentoDe(1, game, [])).toEqual({ tipo: 'papel', viu: false, vistos: 1, total: 3 });
    expect(andamentoDe(9, game, [[9]])).toEqual({ tipo: 'partida', participa: false });
  });

  it('nas outras partidas, diz se a pessoa joga', () => {
    expect(andamentoDe(2, null, [])).toBeNull();
    expect(andamentoDe(2, null, [[1, 3]])).toEqual({ tipo: 'partida', participa: false });
    expect(andamentoDe(2, null, [[1, 3], [2]])).toEqual({ tipo: 'partida', participa: true });
    // RF-14.16: a Partida offline não aparece nos aparelhos.
    expect(andamentoDe(2, partida(true), [])).toBeNull();
  });

  it('reconhece quem joga numa mesa que não tem placar nem turnos (RF-21.1)', () => {
    const created = createMatch({
      players: [1, 2],
      teams: [],
      config: { ...DEFAULT_MATCH_CONFIG, turnUnit: 'none', table: cardExample },
    });
    if (!created.ok) throw new Error(created.error);
    expect(created.match.score.competitors).toEqual([]);
    const outras = [matchParticipantIds(created.match)];
    expect(andamentoDe(2, null, outras)).toEqual({ tipo: 'partida', participa: true });
    expect(andamentoDe(3, null, outras)).toEqual({ tipo: 'partida', participa: false });
  });

  it('lê só o formato conhecido e, sem ele, mostra o texto de sem jogo', () => {
    const papel = { tipo: 'papel', viu: true, vistos: 1, total: 3 };
    expect(lerAndamento({ ...papel, extra: 1 })).toEqual({ andamento: papel });
    expect(lerAndamento({ tipo: 'partida', participa: false })).toEqual({
      andamento: { tipo: 'partida', participa: false },
    });
    expect(lerAndamento({ ...papel, vistos: '1' })).toEqual({});
    expect(lerAndamento({ tipo: 'outro' })).toEqual({});
    expect(lerAndamento(undefined)).toEqual({});
    expect(textosDaEspera(undefined)).toEqual(['O anfitrião vai começar o próximo jogo.']);
  });
});
