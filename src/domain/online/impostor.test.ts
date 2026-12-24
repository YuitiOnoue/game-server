import {
  answerGuess,
  applyVote,
  confirmReveal,
  createGame,
  DEFAULT_IMPOSTOR_CONFIG,
  dismissNotice,
  endByGroup,
  startClosedVote,
  undo,
  type ImpostorGame,
} from '../impostor';
import { seededRandom } from '../random';
import {
  aplicarAcaoImpostor,
  comCores,
  lerAcaoImpostor,
  lerPalavraOnline,
  lerTelaImpostor,
  telaImpostor,
  timerDaRodada,
} from './impostor';

const rnd = seededRandom(3);
const nomes: Record<number, string> = { 1: 'Ana', 2: 'Bruno', 3: 'Carla', 4: 'Davi' };
const nomeDe = (id: number) => nomes[id];

function partida(voting: 'open' | 'closed' = 'closed'): ImpostorGame {
  const created = createGame({
    config: { ...DEFAULT_IMPOSTOR_CONFIG, wordSource: 'master', masterId: 1, voting },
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

  it('votação fechada: vota, depois espera; na rodada, acompanha (IMP-10.6)', () => {
    let game = partida();
    for (const id of [2, 3, 4]) game = confirmReveal(game, rnd, id);
    expect(game.phase).toBe('round');
    expect(telaImpostor(game, 2, nomeDe)?.tela).toBe('impostor-rodada');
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

describe('rodada, eliminação e resultado no aparelho (IMP-10.6, IMP-10.7)', () => {
  const naRodada = (voting: 'open' | 'closed' = 'open') => {
    let game = partida(voting);
    for (const id of [2, 3, 4]) game = confirmReveal(game, rnd, id);
    return { ...game, starterId: 4 };
  };
  const idaEVolta = (tela: unknown) => lerTelaImpostor(JSON.parse(JSON.stringify(tela)));

  it('na votação aberta, avisa e tira o timer', () => {
    const timer = { restanteMs: 5000, rodando: true };
    const tela = telaImpostor(naRodada(), 2, nomeDe, timer, true);
    // `votacao` também vai: a página anterior mostra "Votação em andamento."
    expect(tela).toMatchObject({ votacao: true, votacaoAberta: true, timer: null });
    expect(idaEVolta(tela)).toEqual(tela);
    expect(telaImpostor(naRodada(), 2, nomeDe, timer)).not.toHaveProperty('votacaoAberta');
  });

  it('mostra a rodada a quem joga e ao mestre, não a quem chegou depois', () => {
    const game = naRodada();
    const timer = { restanteMs: 90_000, rodando: true };
    const rodada = {
      tela: 'impostor-rodada',
      nome: 'Carla',
      rodada: 1,
      comeca: { id: 4, name: 'Davi' },
      sairam: [],
      saiu: false,
      votacao: false,
      timer,
      palavras: null,
      podeArriscar: true,
    };
    expect(telaImpostor(game, 3, nomeDe, timer)).toEqual(rodada);
    expect(idaEVolta(rodada)).toEqual(rodada);
    expect(telaImpostor(game, 1, nomeDe, timer)).toEqual({
      ...rodada,
      nome: 'Ana',
      podeArriscar: false,
    });
    expect(telaImpostor(game, 9, () => 'Eva', timer)).toBeNull();
    const unica = { ...game, config: { ...game.config, length: 'single' as const } };
    expect(telaImpostor(unica, 3, nomeDe)).toMatchObject({ rodada: null, timer: null });
  });

  it('a palavra só vai ao aparelho do impostor no resultado (RF-14.8)', () => {
    const rodada = naRodada();
    const palpite = applyVote(rodada, 3, rnd);
    for (const game of [partida(), rodada, startClosedVote(naRodada('closed')), palpite]) {
      expect(JSON.stringify(telaImpostor(game, 3, nomeDe))).not.toContain('Praia');
    }
    expect(telaImpostor(answerGuess(palpite, false, rnd), 3, nomeDe)).toMatchObject({
      tela: 'impostor-resultado',
      palavra: 'Praia',
    });
  });

  it('mostra quem saiu, e o eliminado continua acompanhando', () => {
    // Com 5 na partida, tirar um inocente não termina o jogo.
    let game: ImpostorGame = { ...naRodada('closed'), participants: [2, 3, 4, 5, 6] };
    game = applyVote(game, 2, rnd);
    const eliminacao = {
      tela: 'impostor-eliminacao',
      nome: 'Bruno',
      eliminado: { id: 2, name: 'Bruno' },
      eraImpostor: false,
      errouPalpite: false,
      voce: true,
      vaiAdivinhar: false,
    };
    expect(telaImpostor(game, 2, nomeDe)).toEqual(eliminacao);
    expect(idaEVolta(eliminacao)).toEqual(eliminacao);
    expect(telaImpostor(game, 3, nomeDe)).toMatchObject({ voce: false });
    game = dismissNotice(game);
    expect(telaImpostor(game, 2, nomeDe)).toMatchObject({
      tela: 'impostor-rodada',
      rodada: 2,
      saiu: true,
      sairam: [{ id: 2, name: 'Bruno' }],
    });
    game = startClosedVote(game);
    expect(telaImpostor(game, 2, nomeDe)).toMatchObject({ votacao: true, timer: null });
    expect(telaImpostor(game, 3, nomeDe)?.tela).toBe('impostor-votar');
  });

  it('ninguém saiu e impostor eliminado que vai adivinhar', () => {
    expect(telaImpostor(applyVote(naRodada(), null, rnd), 2, nomeDe)).toMatchObject({
      tela: 'impostor-eliminacao',
      eliminado: null,
    });
    expect(telaImpostor(applyVote(naRodada(), 3, rnd), 2, nomeDe)).toMatchObject({
      eliminado: { id: 3, name: 'Carla' },
      eraImpostor: true,
      vaiAdivinhar: true,
    });
  });

  it('resultado por lado, sem venceu/perdeu para o mestre', () => {
    const game = endByGroup(applyVote(naRodada(), null, rnd));
    const resultado = {
      tela: 'impostor-resultado',
      nome: 'Carla',
      vencedor: 'impostores',
      motivo: 'O grupo encerrou sem pegar o impostor',
      palavra: 'Praia',
      impostores: [{ id: 3, name: 'Carla' }],
      venceu: true,
    };
    expect(telaImpostor(game, 3, nomeDe)).toEqual(resultado);
    expect(idaEVolta(resultado)).toEqual(resultado);
    expect(telaImpostor(game, 2, nomeDe)).toMatchObject({ venceu: false });
    expect(telaImpostor(game, 1, nomeDe)).toMatchObject({ venceu: null });
  });

  it('timer: o da tela do host, o salvo ou o tempo cheio', () => {
    const game = naRodada();
    expect(timerDaRodada(game, { endsAt: 5_000 }, 2_000)).toEqual({
      restanteMs: 3_000,
      rodando: true,
    });
    expect(timerDaRodada(game, { endsAt: 5_000 }, 9_000)).toEqual({ restanteMs: 0, rodando: true });
    expect(timerDaRodada(game, { leftMs: 700 }, 0)).toEqual({ restanteMs: 700, rodando: false });
    expect(timerDaRodada({ ...game, timer: { round: 1, leftMs: 40 } }, null, 0)).toEqual({
      restanteMs: 40,
      rodando: false,
    });
    expect(timerDaRodada(game, null, 0)).toEqual({ restanteMs: 120_000, rodando: false });
    const semTimer = { ...game.config, timer: { enabled: false, seconds: 120 } };
    expect(timerDaRodada({ ...game, config: semTimer }, null, 0)).toBeNull();
  });

  it('manda as palavras possíveis, menos a lista grande demais para a sala (RF-14.13)', () => {
    const com = (words: string[]) =>
      telaImpostor({ ...naRodada(), wordList: { category: 'Lugares', words } }, 3, nomeDe);
    expect(com(['Cinema', 'Praia'])).toMatchObject({
      palavras: { categoria: 'Lugares', palavras: ['Cinema', 'Praia'] },
    });
    expect(com(Array.from({ length: 400 }, (_, i) => `${'é'.repeat(30)}${i}`))).toMatchObject({
      palavras: null,
    });
  });

  it('põe a cor dos jogadores citados e recusa tela malformada', () => {
    const tela = telaImpostor(applyVote(naRodada(), 3, rnd), 2, nomeDe)!;
    expect(comCores(tela, (id) => id * 10)).toMatchObject({ eliminado: { id: 3, cor: 30 } });
    expect(lerTelaImpostor({ ...tela, eliminado: { id: 'x', name: 'Y' } })).toBeNull();
    const rodada = telaImpostor(naRodada(), 2, nomeDe)!;
    expect(lerTelaImpostor({ ...rodada, timer: { restanteMs: -1, rodando: true } })).toBeNull();
    expect(lerTelaImpostor({ ...rodada, palavras: { categoria: 'X', palavras: [1] } })).toBeNull();
  });
});

describe('palpite no aparelho do impostor (IMP-10.8)', () => {
  // Carla (3) é a impostora; Ana (1) é a mestre.
  const naRodada = (extra: Partial<ImpostorGame> = {}): ImpostorGame => {
    let game = partida('open');
    for (const id of [2, 3, 4]) game = confirmReveal(game, rnd, id);
    return { ...game, ...extra };
  };
  const chutar = (game: ImpostorGame, palavra: string | null, jogador = 3) =>
    aplicarAcaoImpostor(game, jogador, { acao: 'impostor-palpite', palavra }, rnd);
  const arriscar = (game: ImpostorGame, jogador = 3) =>
    aplicarAcaoImpostor(game, jogador, { acao: 'impostor-arriscar' }, rnd);

  it('eliminado: acerta sem diferenciar maiúsculas e acentos', () => {
    const palpite = applyVote(naRodada(), 3, rnd);
    expect(telaImpostor(palpite, 3, nomeDe)).toEqual({
      tela: 'impostor-palpite',
      nome: 'Carla',
      eliminado: true,
      opcoes: null,
      enviado: false,
    });
    expect(chutar(palpite, ' PRÁIA ').result).toEqual({
      winner: 'impostors',
      reason: 'wordGuessed',
      guesserId: 3,
    });
    expect(chutar(palpite, null).result?.winner).toBe('innocents');
  });

  it('palpite que não bate fica para o grupo decidir, e desfazer volta à pergunta', () => {
    const palpite = applyVote(naRodada(), 3, rnd);
    const chutou = chutar(palpite, 'Praya');
    expect(chutou).toMatchObject({
      phase: 'guess',
      pendingGuess: { playerId: 3, text: 'Praya' },
    });
    expect(telaImpostor(chutou, 3, nomeDe)).toMatchObject({ enviado: true });
    // Só um palpite por vez.
    expect(chutar(chutou, 'Praia')).toBe(chutou);
    const aceito = answerGuess(chutou, true, rnd);
    expect(aceito.result?.reason).toBe('wordGuessed');
    expect(aceito.pendingGuess).toBeUndefined();
    expect(undo(aceito).pendingGuess?.text).toBe('Praya');
  });

  it('com a lista (IMP-01.12), o app confere sozinho', () => {
    const wordList = { category: 'Lugares', words: ['Cinema', 'Praia'] };
    const palpite = applyVote(naRodada({ wordList }), 3, rnd);
    expect(telaImpostor(palpite, 3, nomeDe)).toMatchObject({ opcoes: ['Cinema', 'Praia'] });
    expect(chutar(palpite, 'Cinema').result?.winner).toBe('innocents');
    expect(chutar(palpite, 'Praia').result?.winner).toBe('impostors');
  });

  it('durante a rodada, o impostor se revela e o host espera o palpite (IMP-04.5)', () => {
    const rodada = naRodada();
    const esperando = arriscar(rodada);
    expect(esperando.pendingGuess).toEqual({ playerId: 3, text: null });
    expect(telaImpostor(esperando, 3, nomeDe)).toMatchObject({
      tela: 'impostor-palpite',
      eliminado: false,
    });
    expect(telaImpostor(esperando, 2, nomeDe)).toEqual({
      tela: 'impostor-adivinhando',
      nome: 'Bruno',
      quem: { id: 3, name: 'Carla' },
    });
    // Enquanto espera, não há votação.
    expect(applyVote(esperando, 2, rnd)).toBe(esperando);
    expect(chutar(esperando, 'praia').result?.reason).toBe('wordGuessed');
    const errou = chutar(esperando, null);
    expect(errou).toMatchObject({ eliminated: [3], notice: { via: 'guess', playerId: 3 } });
    expect(errou.pendingGuess).toBeUndefined();
  });

  it('recusa quem não pode e o que chega fora de hora', () => {
    const rodada = naRodada();
    expect(arriscar(rodada, 2)).toBe(rodada);
    expect(chutar(rodada, 'Praia')).toBe(rodada);
    const palpite = applyVote(rodada, 3, rnd);
    expect(chutar(palpite, 'Praia', 2)).toBe(palpite);
    expect(arriscar(palpite)).toBe(palpite);
    const semPalpite = naRodada({ config: { ...rodada.config, impostorCanGuess: false } });
    expect(arriscar(semPalpite)).toBe(semPalpite);
    const comAviso = applyVote(rodada, null, rnd);
    expect(arriscar(comAviso)).toBe(comAviso);
  });

  it('lê só palpites bem formados', () => {
    const ler = (dados: object) => lerAcaoImpostor({ acao: 'impostor-palpite', ...dados });
    expect(ler({ palavra: 'Praia' })).toEqual({ acao: 'impostor-palpite', palavra: 'Praia' });
    expect(ler({ desistir: true })).toEqual({ acao: 'impostor-palpite', palavra: null });
    expect(ler({ palavra: '  ' })).toBeNull();
    expect(ler({ palavra: 'x'.repeat(41) })).toBeNull();
    expect(ler({})).toBeNull();
    for (const game of [applyVote(naRodada(), 3, rnd), arriscar(naRodada())]) {
      for (const id of [2, 3]) {
        const tela = telaImpostor(game, id, nomeDe);
        expect(lerTelaImpostor(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
      }
    }
  });
});
