import {
  copyName,
  gameOptions,
  presetLabel,
  CUSTOM,
  IMPOSTOR,
  FODINHA,
  QUEM_SOU_EU,
  STOP,
  FORBIDDEN_WORD,
  MIME_GAME,
  SECRET_ROLES,
  SECRET_ORDER_GAME,
  FODINHA_PRESET_QR_PREFIX,
  DEFAULT_FODINHA_PRESET,
  decodePresetShare,
  DEFAULT_PRESET_CONFIG,
  encodePresetShare,
  EXAMPLE_PRESETS,
  defaultImpostorPresetConfig,
  isFactoryLocalSecretPreset,
  impostorPresetForMode,
  normalizePresetConfig,
  PRESET_QR_PREFIX,
  IMPOSTOR_PRESET_QR_PREFIX,
  presetKindOf,
  presetForGame,
  validatePresetName,
  type PresetConfig,
} from './preset';
import { DEFAULT_WEIGHTS, gameKey } from './ranking';

/** Jogos prontos que estes testes não olham. */
const OTHERS = [STOP, FORBIDDEN_WORD, SECRET_ROLES, SECRET_ORDER_GAME] as const;

describe('presets (RF-10)', () => {
  const existing = [
    { id: 1, name: 'Truco' },
    { id: 2, name: 'Mímica' },
  ];

  it('exige nome e não aceita nome repetido, sem contar maiúsculas e acentos', () => {
    expect(validatePresetName('  ', existing)).toBe('empty');
    expect(validatePresetName('mimica', existing)).toBe('duplicate');
    expect(validatePresetName('Mímica', existing, 2)).toBeNull();
    expect(validatePresetName('Copas', existing)).toBeNull();
  });

  it('dá à cópia o próximo número livre (RF-10.3, RF-10.7)', () => {
    expect(copyName('Truco', ['Truco'])).toBe('Truco (2)');
    expect(copyName('Truco', ['Truco', 'Truco (2)'])).toBe('Truco (3)');
    expect(copyName('Truco (2)', ['Truco', 'Truco (2)'])).toBe('Truco (3)');
    expect(copyName('Uno', ['Truco'])).toBe('Uno');
  });

  it('completa configurações antigas com os valores padrão', () => {
    expect(normalizePresetConfig(null)).toEqual({
      ...DEFAULT_PRESET_CONFIG,
      match: { ...DEFAULT_PRESET_CONFIG.match, shortcuts: [] },
    });
    const partial = normalizePresetConfig({
      match: { turnUnit: 'team' } as never,
      weights: { wins: 7 } as never,
    });
    expect(partial.match.turnUnit).toBe('team');
    expect(partial.match.scoring.by).toBe('player');
    expect(partial.weights).toEqual({ ...DEFAULT_WEIGHTS, wins: 3 });
  });

  it('descarta atalhos desconhecidos', () => {
    const config = normalizePresetConfig({
      match: { ...DEFAULT_PRESET_CONFIG.match, shortcuts: ['dados', 'xadrez' as never] },
    });
    expect(config.match.shortcuts).toEqual(['dados']);
  });

  it('compartilha a configuração do banco do grupo e preserva o padrão dos presets antigos', () => {
    const match = { ...DEFAULT_PRESET_CONFIG.match, shortcuts: ['palavras'] as const };
    const config: PresetConfig = {
      ...DEFAULT_PRESET_CONFIG,
      match: { ...match, shortcuts: [...match.shortcuts], groupWords: 4 },
    };
    const shared = (groupWords?: number) =>
      decodePresetShare(
        encodePresetShare('Mímica', { ...config, match: { ...config.match, groupWords } }),
      )?.config.match.groupWords;
    expect(shared(4)).toBe(4);
    expect(shared()).toBeUndefined();
    expect(shared(11)).toBeUndefined();
  });

  it('mantém a exibição da ordem válida e descarta a desconhecida (RF-03.9)', () => {
    const base = DEFAULT_PRESET_CONFIG.match;
    expect(normalizePresetConfig({ match: { ...base, orderView: 'all' } }).match.orderView).toBe(
      'all',
    );
    expect(
      normalizePresetConfig({ match: { ...base, orderView: 'tudo' as never } }).match,
    ).not.toHaveProperty('orderView');
  });

  it('acha o preset do jogo pelo nome (pesos do ranking)', () => {
    expect(presetForGame(existing, gameKey('MIMICA'))?.id).toBe(2);
    expect(presetForGame(existing, 'uno')).toBeUndefined();
  });

  it('presets de exemplo já estão no formato completo (RF-10.6)', () => {
    for (const example of EXAMPLE_PRESETS) {
      expect(normalizePresetConfig(example.config)).toEqual(example.config);
    }
    expect(EXAMPLE_PRESETS.map((p) => p.name)).toEqual([
      'Truco',
      'Tranca',
      'Copas',
      'Mímica',
      'Local secreto',
      'Fodinha 2',
    ]);
    // LOC-09: o Local secreto é um preset do Impostor.
    expect(presetKindOf(EXAMPLE_PRESETS[4].config)).toBe('impostor');
    expect(presetKindOf(EXAMPLE_PRESETS[0].config)).toBe('match');
    // RF-03.8: o Truco não controla turnos.
    expect(EXAMPLE_PRESETS[0].config.match.turnUnit).toBe('none');
  });
});

describe('padrão de votação do Local secreto (LOC-09.2)', () => {
  const example = EXAMPLE_PRESETS.find((p) => p.name === 'Local secreto')!;
  const compact = {
    name: example.name,
    config: { order: 'list' as const, impostor: example.config.impostor },
  };

  it('reconhece apenas a configuração de fábrica, não um preset salvo ou renomeado', () => {
    expect(isFactoryLocalSecretPreset(compact)).toBe(true);
    expect(isFactoryLocalSecretPreset(example)).toBe(false);
    expect(isFactoryLocalSecretPreset({ ...compact, name: 'Minha mesa' })).toBe(false);
    expect(
      isFactoryLocalSecretPreset({
        ...compact,
        config: {
          ...compact.config,
          impostor: { ...example.config.impostor!, voting: 'closed' },
        },
      }),
    ).toBe(false);
  });

  it('usa o padrão do modo sem mudar a configuração guardada', () => {
    const factory = { ...example, factoryLocalSecret: true as const };
    expect(impostorPresetForMode(factory, 'offline')?.voting).toBe('open');
    expect(impostorPresetForMode(factory, 'online')?.voting).toBe('closed');
    expect(example.config.impostor?.voting).toBe('open');
    expect(impostorPresetForMode(example, 'online')?.voting).toBe('open');
    expect(defaultImpostorPresetConfig().impostor?.voting).toBe('open');
  });
});

describe('QR code do preset (RF-10.7)', () => {
  it('leva Campainha no mesmo formato dos outros atalhos', () => {
    const config: PresetConfig = {
      ...DEFAULT_PRESET_CONFIG,
      match: { ...DEFAULT_PRESET_CONFIG.match, shortcuts: ['campainha', 'dados'] },
    };
    const text = encodePresetShare('Jogo com campainha', config);
    expect(text.startsWith(PRESET_QR_PREFIX)).toBe(true);
    expect(decodePresetShare(text)).toEqual({ name: 'Jogo com campainha', config });
    expect(
      decodePresetShare(text.replace('"campainha"', '"futuro"'))?.config.match.shortcuts,
    ).toEqual(['dados']);
  });

  it('codifica e decodifica nome e configuração', () => {
    const { name, config } = EXAMPLE_PRESETS[3];
    const text = encodePresetShare(name, config);
    expect(text.startsWith(PRESET_QR_PREFIX)).toBe(true);
    expect(decodePresetShare(text)).toEqual({ name, config });
  });

  it('preset do Impostor usa a versão 2 do formato (RF-10.9)', () => {
    const { name, config } = EXAMPLE_PRESETS[4];
    const text = encodePresetShare(name, config);
    expect(text.startsWith(IMPOSTOR_PRESET_QR_PREFIX)).toBe(true);
    expect(decodePresetShare(text)).toEqual({ name, config });
    // O mestre nunca vai no QR code.
    const withMaster = { ...config, impostor: { ...config.impostor!, masterId: 7 } as never };
    expect(
      decodePresetShare(encodePresetShare(name, withMaster))?.config.impostor,
    ).not.toHaveProperty('masterId');
  });

  it('preset novo do Impostor e o Local secreto usam a duração dinâmica (IMP-01.10)', () => {
    expect(defaultImpostorPresetConfig().impostor?.length).toBe('dynamic');
    expect(EXAMPLE_PRESETS[4].config.impostor?.length).toBe('dynamic');
  });

  it('a duração dinâmica vai como várias rodadas para um app antigo (IMP-01.10)', () => {
    const { name, config } = EXAMPLE_PRESETS[4];
    const dynamic = { ...config, impostor: { ...config.impostor!, length: 'dynamic' as const } };
    const text = encodePresetShare(name, dynamic);
    const shared = JSON.parse(text.slice(IMPOSTOR_PRESET_QR_PREFIX.length));
    expect(shared.c.impostor).toMatchObject({ length: 'multi', dynamic: true });
    expect(decodePresetShare(text)?.config.impostor).toEqual(
      normalizePresetConfig(dynamic).impostor,
    );
    expect(decodePresetShare(text)?.config.impostor?.length).toBe('dynamic');
  });

  it('recusa textos que não são preset', () => {
    expect(decodePresetShare('https://exemplo.com')).toBeNull();
    expect(decodePresetShare(`${PRESET_QR_PREFIX}{quebrado`)).toBeNull();
    expect(decodePresetShare(`${PRESET_QR_PREFIX}{"n":"  ","c":{}}`)).toBeNull();
    expect(decodePresetShare(`${PRESET_QR_PREFIX}{"n":"Uno"}`)).toBeNull();
  });

  it('completa uma configuração parcial com os valores padrão', () => {
    const decoded = decodePresetShare(`${PRESET_QR_PREFIX}{"n":"Uno","c":{"order":"shuffle"}}`);
    expect(decoded?.config.order).toBe('shuffle');
    expect(decoded?.config.match.turnUnit).toBe('player');
  });
});

describe('acerto e fechamento no preset (RF-05.12, RF-05.13, RF-03.10)', () => {
  it('guarda pontos válidos e descarta valores estranhos', () => {
    const ok = normalizePresetConfig({
      match: {
        ...DEFAULT_PRESET_CONFIG.match,
        hitPoints: 2,
        offerCloseRound: true,
        adjustOnClose: true,
      },
    });
    expect(ok.match.hitPoints).toBe(2);
    expect(ok.match.adjustOnClose).toBe(true);
    expect(ok.match.offerCloseRound).toBe(true);
    const bad = normalizePresetConfig({
      match: {
        ...DEFAULT_PRESET_CONFIG.match,
        adjustOnClose: 'sim' as unknown as boolean,
        hitPoints: -1,
        offerCloseRound: 'sim' as unknown as boolean,
      },
    });
    expect(bad.match).not.toHaveProperty('hitPoints');
    expect(bad.match).not.toHaveProperty('offerCloseRound');
    expect(bad.match).not.toHaveProperty('adjustOnClose');
  });
});

describe('jogos disponíveis em Nova partida (RF-10.8)', () => {
  it.each([
    [true, true, ['Local secreto', 'Impostor']],
    [true, false, ['Impostor']],
    [false, true, ['Local secreto']],
    [false, false, []],
  ] as const)('Impostor %s e Local secreto %s', (impostor, local, expected) => {
    const place = { ...EXAMPLE_PRESETS[4], id: 42, hidden: !local };
    const options = gameOptions(
      'offline',
      [place],
      new Set([FODINHA, QUEM_SOU_EU, ...OTHERS, ...(impostor ? [] : ([IMPOSTOR] as const))]),
      4,
      false,
    );
    expect(options.map((o) => o.label)).toEqual(['Partida livre', ...expected]);
  });
  it('desabilita com o motivo o que pede mais jogadores e oculta a Fodinha em andamento (RF-10.13)', () => {
    const preset = {
      name: 'Fodinha',
      id: 1,
      hidden: false,
      config: { ...DEFAULT_PRESET_CONFIG, fodinha: DEFAULT_FODINHA_PRESET },
    };
    const list = (players: number, active = false) =>
      gameOptions(
        'offline',
        [preset],
        new Set([IMPOSTOR, QUEM_SOU_EU, ...OTHERS]),
        players,
        active,
      );
    const free = { value: CUSTOM, label: 'Partida livre' };
    const disabledReason = 'Precisa de 2 jogadores. Falta 1.';
    expect(list(1)).toEqual([
      free,
      { value: 1, label: 'Fodinha (preset)', disabledReason },
      { value: FODINHA, label: 'Fodinha', disabledReason },
    ]);
    expect(list(2)).toEqual([
      free,
      { value: 1, label: 'Fodinha (preset)' },
      { value: FODINHA, label: 'Fodinha' },
    ]);
    expect(list(2, true)).toEqual([free, { value: FODINHA, label: 'Fodinha' }]);
  });
  it('habilita cada jogo a partir do mínimo dele, se não estiver oculto (QSE-01.1, RF-10.13)', () => {
    const local = { ...EXAMPLE_PRESETS[4], id: 42, hidden: false };
    const enabled = (players: number, hidden: (typeof FODINHA | typeof QUEM_SOU_EU)[] = []) =>
      gameOptions('offline', [local], new Set([...hidden, ...OTHERS]), players, false)
        .filter((o) => !o.disabledReason)
        .map((o) => o.label);
    expect(enabled(1)).toEqual(['Partida livre']);
    expect(enabled(2)).toEqual(['Partida livre', 'Fodinha', 'Quem sou eu?']);
    expect(enabled(2, [QUEM_SOU_EU])).toEqual(['Partida livre', 'Fodinha']);
    expect(enabled(3)).toEqual(['Partida livre', 'Impostor', 'Fodinha', 'Quem sou eu?']);
    expect(enabled(4)).toContain('Local secreto');
    expect(presetLabel('quem sou eu?')).toBe('quem sou eu? (preset)');
    expect(presetLabel('Mímica')).toBe('Mímica');
  });
});
describe('Partida offline e online (RF-10.14)', () => {
  const presets = EXAMPLE_PRESETS.map((p, i) => ({ ...p, id: i + 1, hidden: false }));
  const labels = (mode: 'offline' | 'online', players = 4, hidden: (typeof IMPOSTOR)[] = []) =>
    gameOptions(mode, presets, new Set(hidden), players, false).map((o) => o.label);

  it('põe cada jogo no modo em que ele existe', () => {
    expect(labels('offline')).toEqual([
      'Partida livre',
      ...EXAMPLE_PRESETS.map((p) => p.name),
      'Impostor',
      'Fodinha',
      'Quem sou eu?',
      'Stop',
      'Palavra proibida',
      'Funções secretas',
      'Ordem Secreta',
    ]);
    expect(labels('online')).toEqual([
      'Local secreto',
      'Impostor',
      'Quem sou eu?',
      'Stop',
      'Palavra proibida',
      'Funções secretas',
      'Ordem Secreta',
      'Adivinhe a frase',
      'Meu top 5',
      'Quem é mais provável?',
      'Mímica',
    ]);
  });
  it('marca na offline os jogos que também estão na online', () => {
    const online = labels('online');
    const offline = gameOptions('offline', presets, new Set(), 4, false);
    const marked = offline.filter((o) => o.online).map((o) => o.label);
    // Na offline, "Mímica" é o preset de placar; o jogo só existe na online (MIM-01.1).
    expect(marked).toEqual(
      offline.map((o) => o.label).filter((l) => online.includes(l) && l !== 'Mímica'),
    );
    expect(marked).toEqual(expect.arrayContaining(['Local secreto', 'Impostor']));
    expect(gameOptions('online', presets, new Set(), 4, false).some((o) => o.online)).toBe(false);
  });
  it('ORD-01.1: oferece Ordem Secreta para grupos que cabem no sorteio', () => {
    const order = (players: number) =>
      gameOptions('offline', [], new Set(), players, false).find(
        ({ value }) => value === SECRET_ORDER_GAME,
      );
    expect(order(2)?.disabledReason).toBe('Precisa de 3 jogadores. Falta 1.');
    expect(order(3)?.disabledReason).toBeUndefined();
    expect(order(101)?.disabledReason).toBe('Até 100 jogadores.');
  });
  it('vale a escolha de Presets nos dois modos', () => {
    expect(labels('offline', 4, [IMPOSTOR])).not.toContain('Impostor');
    expect(labels('online', 4, [IMPOSTOR])).not.toContain('Impostor');
  });
  it('a Palavra proibida e a Mímica pedem 3 na online, por causa do "Sem times" (PRO-07.1, MIM-06.1)', () => {
    const reason = (mode: 'offline' | 'online', players: number, game: number = FORBIDDEN_WORD) =>
      gameOptions(mode, [], new Set(), players, false).find((o) => o.value === game)
        ?.disabledReason;
    expect(reason('online', 2)).toBe('Precisa de 3 jogadores. Falta 1.');
    expect(reason('online', 3)).toBeUndefined();
    expect(reason('offline', 3)).toBe('Precisa de 4 jogadores. Falta 1.');
    expect(reason('online', 2, MIME_GAME)).toBe('Precisa de 3 jogadores. Falta 1.');
    expect(reason('online', 3, MIME_GAME)).toBeUndefined();
  });
  it('com um jogador só, não há jogo online para começar (RF-10.13)', () => {
    const options = gameOptions('online', presets, new Set(), 1, false);
    expect(options.every((o) => o.disabledReason)).toBe(true);
  });
});
describe('preset da Fodinha (RF-10.12)', () => {
  it('guarda vidas e modo em QR próprio e recusa versões trocadas', () => {
    const fodinha = { initialLives: 9, mode: 'manual' as const };
    const config = { ...DEFAULT_PRESET_CONFIG, fodinha };
    const text = encodePresetShare('Cartas', config);
    expect(text.startsWith(FODINHA_PRESET_QR_PREFIX)).toBe(true);
    expect(decodePresetShare(text)).toEqual({ name: 'Cartas', config });
    expect(decodePresetShare(text.replace(FODINHA_PRESET_QR_PREFIX, PRESET_QR_PREFIX))).toBeNull();
    expect(decodePresetShare(FODINHA_PRESET_QR_PREFIX + '{"n":"Cartas","c":{}}')).toBeNull();
  });
  it('aplica limites às vidas e valida o modo', () => {
    expect(
      normalizePresetConfig({ fodinha: { initialLives: 1000, mode: 'manual' } }).fodinha,
    ).toEqual({ initialLives: 99, mode: 'manual' });
    expect(
      normalizePresetConfig({ fodinha: { initialLives: -1, mode: 'automatic' } }).fodinha
        ?.initialLives,
    ).toBe(1);
    expect(
      normalizePresetConfig({ fodinha: { initialLives: NaN, mode: 'x' as never } }).fodinha,
    ).toEqual(DEFAULT_FODINHA_PRESET);
  });
});

test('RF-10.6, RF-21.6: Fodinha 2 é exemplo de mesa escondido e exige duas pessoas', () => {
  const example = EXAMPLE_PRESETS.find((preset) => preset.name === 'Fodinha 2')!;
  expect(example.hidden).toBe(true);
  expect(presetKindOf(example.config)).toBe('match');
  const preset = { ...example, id: 42, hidden: true };
  const options = (hidden: boolean, players: number) =>
    gameOptions('offline', [{ ...preset, hidden }], new Set(), players, false);
  expect(options(true, 2).find((option) => option.value === 42)).toBeUndefined();
  expect(options(false, 1).find((option) => option.value === 42)?.disabledReason).toBeTruthy();
  expect(options(false, 2).find((option) => option.value === 42)?.disabledReason).toBeUndefined();
  expect(decodePresetShare(encodePresetShare(example.name, example.config))?.config).toEqual(
    example.config,
  );
});
