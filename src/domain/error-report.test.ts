import {
  buildErrorReport,
  cleanMessage,
  cleanRoute,
  cleanStack,
  isNoise,
  parseErrorReport,
  type ErrorContext,
} from './error-report';

const context: ErrorContext = {
  source: 'geral',
  version: '0.36.0',
  platform: 'web',
  route: '/sessao/12/dados',
  system: 'Safari',
  at: 1000,
};

describe('limpeza (RNF-13)', () => {
  it('tira da mensagem os textos que podem ser de quem joga', () => {
    expect(cleanMessage(`Unexpected token 'M', "Maria" is not valid JSON`)).toBe(
      'Unexpected token "…" is not valid JSON',
    );
    expect(cleanMessage('Jogador "Ana "Bia" Souza" repetido')).toBe('Jogador "…" repetido');
    expect(cleanMessage('Jogador "Ana\nSouza" repetido')).toBe('Jogador "…" repetido');
    expect(cleanMessage('Texto "a" e "cortado Maria')).toBe('Texto "…"');
    expect(cleanMessage("Can't find variable: jogo")).toBe("Can't find variable: jogo");
  });

  it('mantém o nome da propriedade citado pelo navegador', () => {
    const message = "Cannot read properties of undefined (reading 'nome')";
    expect(cleanMessage(message)).toBe(message);
  });

  it('do banco ficam só o comando e a tabela, sem os parâmetros', () => {
    const message = 'Failed query: insert into "players" ("name") values (?)\nparams: Maria';
    expect(cleanMessage(message)).toBe('Falha no banco: insert players');
    expect(cleanMessage("Failed to run the query 'rollback'")).toBe('Falha no banco: rollback');
  });

  it('da pilha ficam só as linhas de código, nos três formatos', () => {
    const stack = [
      'Error: Maria',
      'at casa da Maria',
      '    at jogar (https://app.dev/_expo/entry-abc.js:1:234)',
      '    at https://app.dev/_expo/entry-abc.js:9:8',
      '    at anonymous (address at index.android.bundle:1:5678)',
      'jogar@https://app.dev/_expo/entry-abc.js:1:234',
    ].join('\n');
    expect(cleanStack(stack).split('\n')).toEqual([
      'at jogar (/_expo/entry-abc.js:1:234)',
      'at /_expo/entry-abc.js:9:8',
      'at anonymous (address at index.android.bundle:1:5678)',
      'jogar@/_expo/entry-abc.js:1:234',
    ]);
  });

  it('a tela sai sem ids nem código de sala', () => {
    expect(cleanRoute('/sessao/12/dados?nome=Maria')).toBe('/sessao/:id/dados');
    expect(cleanRoute('/s/ABC23')).toBe('/s/:codigo');
    expect(cleanRoute('/s/abcde')).toBe('/s/:codigo');
    expect(cleanRoute('/')).toBe('/');
  });
});

describe('buildErrorReport', () => {
  it('junta as causas e não vaza dados em nenhum campo', () => {
    const cause = new Error('UNIQUE constraint failed: players.name');
    const error = new Error('Failed query: insert into "players" values (?)\nparams: Maria', {
      cause,
    });
    const report = buildErrorReport(error, context);
    expect(report.message).toBe(
      'Falha no banco: insert players ← UNIQUE constraint failed: players.name',
    );
    expect(report.code).toMatch(/^E-[2-9A-HJ-NP-Z]{4}$/);
    expect(JSON.stringify(report)).not.toContain('Maria');
  });

  it('não envia um valor lançado que não é Error', () => {
    expect(JSON.stringify(buildErrorReport('Maria', context))).not.toContain('Maria');
  });

  it('erros iguais têm o mesmo código, e outra versão muda o código', () => {
    const error = new Error('x');
    const code = buildErrorReport(error, context).code;
    expect(buildErrorReport(error, { ...context, at: 5, route: '/' }).code).toBe(code);
    expect(buildErrorReport(error, { ...context, version: '0.37.0' }).code).not.toBe(code);
  });
});

it('distingue builds de DEV que têm a mesma versão e conserva o build ao receber', () => {
  const error = new Error('Falhou');
  const build = `dev-${'a'.repeat(40)}`;
  const morning = buildErrorReport(error, { ...context, build });
  const afternoon = buildErrorReport(error, { ...context, build: `dev-${'b'.repeat(40)}` });
  expect(morning.version).toBe(afternoon.version);
  expect(morning.code).not.toBe(afternoon.code);
  expect(parseErrorReport(morning, 2000)).toEqual(morning);
  expect(parseErrorReport(afternoon, 2000)).toEqual(afternoon);
});

describe('parseErrorReport', () => {
  const report = buildErrorReport(
    new Error('fora ← dentro', { cause: new Error('Falhou') }),
    context,
  );

  it('aceita o envio do app sem mudar nada, com o mesmo código', () => {
    expect(parseErrorReport(JSON.parse(JSON.stringify(report)), 2000)).toEqual(report);
  });

  it.each([
    ['Chrome', '    at jogar (https://app.dev/_expo/entry-abc.js:1:234)'],
    ['Chrome sem nome', '    at https://app.dev/_expo/entry-abc.js:9:8'],
    ['Hermes', '    at jogar (address at index.android.bundle:1:5678)'],
    ['Safari', 'jogar@https://app.dev/_expo/entry-abc.js:1:234'],
    ['Safari sem nome', '@https://app.dev/_expo/entry-abc.js:1:234'],
  ])('mantém a pilha e o código ao limpar de novo: %s', (_, frame) => {
    const error = new Error('x');
    error.stack = frame;
    const sent = buildErrorReport(error, context);
    expect(sent.stack).not.toBe('');
    expect(parseErrorReport(sent, 2000)).toEqual(sent);
  });

  it('refaz a limpeza e o código de um envio forjado', () => {
    const forged = parseErrorReport(
      { ...report, code: 'E-XXXX', message: 'Jogador "Maria"', stack: '<script>', at: 9e15 },
      2000,
    );
    expect(forged).toMatchObject({ message: 'Jogador "…"', stack: '', at: 2000 });
    expect(forged?.code).not.toBe('E-XXXX');
  });

  it.each([
    null,
    'texto',
    {},
    { ...report, source: 'outra' },
    { ...report, version: 'compre já' },
    { ...report, build: '../lista' },
    { ...report, build: `dev-${'a'.repeat(40)}`, platform: 'android' },
    { ...report, platform: 'windows' },
    { ...report, at: null },
  ])('recusa o que não tem o formato: %j', (value) => {
    expect(parseErrorReport(value, 2000)).toBeNull();
  });
});

it('ignora avisos do navegador e de extensões', () => {
  expect(isNoise(new Error('ResizeObserver loop completed'))).toBe(true);
  const extension = new Error('x');
  extension.stack = 'Error: x\n at f (chrome-extension://abc/a.js:1:1)';
  expect(isNoise(extension)).toBe(true);
  expect(isNoise(new Error('x'))).toBe(false);
});
