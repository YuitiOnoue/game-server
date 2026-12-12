import {
  confirmReveal,
  createGame,
  DEFAULT_IMPOSTOR_CONFIG,
  startClosedVote,
  type ImpostorGame,
} from '../impostor';
import { seededRandom } from '../random';
import {
  aplicarAcaoImpostor,
  lerAcaoImpostor,
  lerPalavraOnline,
  lerTelaImpostor,
  telaImpostor,
} from './impostor';

const rnd = seededRandom(3);
const nomes: Record<number, string> = { 1: 'Ana', 2: 'Bruno', 3: 'Carla', 4: 'Davi' };
const nomeDe = (id: number) => nomes[id];

function partida(voting: 'open' | 'closed' = 'closed'): ImpostorGame {
  const created = createGame({
    config: { ...DEFAULT_IMPOSTOR_CONFIG, masterId: 1, voting },
    players: [1, 2, 3, 4],
    word: { text: 'Praia', hint: 'Verão', authorId: null },
    random: rnd,
  });
  if (!created.ok) throw new Error(created.error);
  return { ...created.game, impostors: [3] };
}

describe('telas do Impostor no aparelho (IMP-10.1, IMP-10.4, IMP-10.5)', () => {
  it('mostra o papel de cada um até ele confirmar', () => {
    let game = partida();
    expect(telaImpostor(game, 2, nomeDe)).toEqual({
      tela: 'impostor-revelar',
      nome: 'Bruno',
      papel: 'inocente',
      palavra: 'Praia',
      dica: null,
    });
    expect(telaImpostor(game, 3, nomeDe)).toEqual({
      tela: 'impostor-revelar',
      nome: 'Carla',
      papel: 'impostor',
      palavra: null,
      dica: 'Verão',
    });
    // O mestre não tem papel para ver.
    expect(telaImpostor(game, 1, nomeDe)).toBeNull();
    game = aplicarAcaoImpostor(game, 2, { acao: 'impostor-vi' }, rnd);
    expect(telaImpostor(game, 2, nomeDe)).toBeNull();
    expect(telaImpostor(game, 3, nomeDe)?.tela).toBe('impostor-revelar');
  });

  it('votação fechada: vota, depois espera; na rodada não mostra nada', () => {
    let game = partida();
    for (const id of [2, 3, 4]) game = confirmReveal(game, rnd, id);
    expect(game.phase).toBe('round');
    expect(telaImpostor(game, 2, nomeDe)).toBeNull();
    game = startClosedVote(game);
    expect(telaImpostor(game, 2, nomeDe)).toEqual({
      tela: 'impostor-votar',
      nome: 'Bruno',
      opcoes: [
        { id: 3, name: 'Carla' },
        { id: 4, name: 'Davi' },
      ],
    });
    game = aplicarAcaoImpostor(game, 2, { acao: 'impostor-voto', jogador: 3 }, rnd);
    expect(telaImpostor(game, 2, nomeDe)).toEqual({ tela: 'impostor-votou', nome: 'Bruno' });
    // Voto em si mesmo ou repetido não muda nada.
    expect(aplicarAcaoImpostor(game, 4, { acao: 'impostor-voto', jogador: 4 }, rnd)).toBe(game);
    expect(aplicarAcaoImpostor(game, 2, { acao: 'impostor-voto', jogador: 4 }, rnd)).toBe(game);
  });

  it('lê só respostas e telas bem formadas', () => {
    expect(lerAcaoImpostor({ acao: 'impostor-vi' })).toEqual({ acao: 'impostor-vi' });
    expect(lerAcaoImpostor({ acao: 'impostor-voto', jogador: 3 })).toEqual({
      acao: 'impostor-voto',
      jogador: 3,
    });
    expect(lerAcaoImpostor({ acao: 'impostor-voto', jogador: '3' })).toBeNull();
    expect(lerAcaoImpostor(null)).toBeNull();
    const tela = telaImpostor(partida(), 2, nomeDe);
    expect(lerTelaImpostor(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
    expect(lerTelaImpostor({ tela: 'impostor-revelar', nome: 'X', papel: 'chefe' })).toBeNull();
    expect(
      lerTelaImpostor({ tela: 'impostor-votar', nome: 'X', opcoes: [{ id: 'a', name: 'Y' }] }),
    ).toBeNull();
  });
});

describe('palavra escrita no aparelho (IMP-10.2, IMP-10.3)', () => {
  it('lê a palavra mandada, dentro dos limites', () => {
    expect(lerPalavraOnline({ acao: 'impostor-palavra', palavra: 'Praia', dica: '' })).toEqual({
      palavra: 'Praia',
      dica: '',
    });
    expect(lerPalavraOnline({ acao: 'impostor-palavra', palavra: 'x'.repeat(41), dica: '' })).toBe(
      null,
    );
    expect(lerPalavraOnline({ acao: 'impostor-palavra', palavra: 3, dica: '' })).toBeNull();
    expect(lerPalavraOnline({ acao: 'impostor-vi' })).toBeNull();
  });

  it('lê as telas de escrever e de espera', () => {
    const escrever = {
      tela: 'impostor-escrever',
      nome: 'Bruno',
      quem: 'mestre',
      dicaObrigatoria: true,
      erro: null,
      tentativa: 0,
    } as const;
    expect(lerTelaImpostor({ ...escrever })).toEqual(escrever);
    expect(lerTelaImpostor({ ...escrever, quem: 'chefe' })).toBeNull();
    expect(lerTelaImpostor({ ...escrever, tentativa: '1' })).toBeNull();
    expect(lerTelaImpostor({ tela: 'impostor-escreveu', nome: 'Bruno' })).toEqual({
      tela: 'impostor-escreveu',
      nome: 'Bruno',
    });
  });
});
