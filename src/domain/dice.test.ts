import {
  availableDice,
  COIN,
  describeSelection,
  formatRoll,
  LETTER_DIE,
  MAX_NUMBER_ABS,
  parseRangeBound,
  MAX_DICE_PER_TYPE,
  numericFace,
  resizeFaces,
  rollDice,
  sanitizeSelection,
  selectedDiceCount,
  STANDARD_DICE,
  summarizeGroup,
  playersDieType,
  validateCustomDie,
  inferRollKind,
} from './dice';
import { seededRandom } from './random';

const dice = availableDice([
  { id: 7, name: 'Cores', faces: ['Azul', 'Verde', 'Vermelho'] },
  { id: 8, name: 'Bônus', faces: ['+2', 'Nada', '-1'] },
]);

describe('tipos de dado', () => {
  it('lista moeda, d4 a d100, Número, Letra e depois os personalizados', () => {
    expect(dice.map((d) => d.label)).toEqual([
      'Moeda',
      'd4',
      'd6',
      'd8',
      'd10',
      'd12',
      'd20',
      'd100',
      'Número',
      'Letra',
      'Cores',
      'Bônus',
    ]);
    expect(STANDARD_DICE[0]).toBe(COIN);
    expect(STANDARD_DICE.find((d) => d.key === 'd8')!.faces).toHaveLength(8);
    expect(STANDARD_DICE.find((d) => d.key === 'd12')!.faces).toEqual(
      Array.from({ length: 12 }, (_, i) => String(i + 1)),
    );
    expect(STANDARD_DICE[7].faces).toHaveLength(100);
    expect(dice[10].key).toBe('custom:7');
  });
});

describe('dado de jogadores', () => {
  const custom = [{ id: 7, name: 'Cores', faces: ['Azul', 'Verde'] }];

  it('aparece em primeiro, antes da moeda, com os jogadores como faces', () => {
    const withPlayers = availableDice(custom, ['Ana', 'Bia', 'Caio']);
    expect(withPlayers.map((d) => d.label).slice(0, 2)).toEqual(['Jogadores', 'Moeda']);
    expect(withPlayers.map((d) => d.label).slice(-2)).toEqual(['Letra', 'Cores']);
    expect(withPlayers[0]).toEqual({
      key: 'players',
      label: 'Jogadores',
      faces: ['Ana', 'Bia', 'Caio'],
      summable: false,
    });
  });

  it('só existe com pelo menos 2 jogadores', () => {
    expect(playersDieType([])).toBeNull();
    expect(playersDieType(['Ana'])).toBeNull();
    expect(availableDice(custom, ['Ana']).map((d) => d.key)).not.toContain('players');
  });

  it('sorteia um jogador e não entra na soma', () => {
    const all = availableDice([], ['Ana', 'Bia', '7']);
    const result = rollDice({ players: 3, d6: 1 }, all, seededRandom(3));
    const players = result.groups.find((g) => g.label === 'Jogadores')!;
    expect(players.values).toHaveLength(3);
    for (const v of players.values) expect(['Ana', 'Bia', '7']).toContain(v);
    const d6 = result.groups.find((g) => g.label === 'd6')!;
    expect(result.total).toBe(Number(d6.values[0]));
  });

  it('sai da seleção quando a sessão fica com menos de 2 jogadores', () => {
    expect(sanitizeSelection({ players: 2, d6: 1 }, availableDice([], ['Ana']))).toEqual({ d6: 1 });
  });
});

describe('seleção', () => {
  it('descarta tipos inexistentes, zeros e limita a quantidade', () => {
    expect(
      sanitizeSelection({ d6: 2, d7: 1, coin: 0, 'custom:99': 3, d20: 999, d4: -1 }, dice),
    ).toEqual({ d6: 2, d20: MAX_DICE_PER_TYPE });
  });

  it('conta e descreve na ordem da tela', () => {
    const selection = { coin: 1, d6: 2, d20: 1 };
    expect(selectedDiceCount(selection)).toBe(4);
    expect(describeSelection(selection, dice)).toBe('1×Moeda + 2×d6 + 1×d20');
  });
});

describe('rollDice (RF-06.9, RF-06.10)', () => {
  it('rola a quantidade escolhida de cada tipo, dentro das faces', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const result = rollDice({ d20: 1, d6: 2, coin: 1 }, dice, seededRandom(seed));
      expect(result.groups.map((g) => [g.label, g.values.length])).toEqual([
        ['Moeda', 1],
        ['d6', 2],
        ['d20', 1],
      ]);
      const [coin, d6, d20] = result.groups;
      for (const v of d6.values) expect(Number(v)).toBeGreaterThanOrEqual(1);
      for (const v of d6.values) expect(Number(v)).toBeLessThanOrEqual(6);
      expect(Number(d20.values[0])).toBeLessThanOrEqual(20);
      expect(COIN.faces).toContain(coin.values[0]);
      // A moeda não entra na soma.
      expect(result.total).toBe([...d6.values, ...d20.values].map(Number).reduce((a, b) => a + b));
    }
  });

  it('cobre todas as faces ao longo de muitas jogadas', () => {
    const random = seededRandom(1);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(rollDice({ d6: 1 }, dice, random).groups[0].values[0]);
    expect([...seen].sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('soma só faces numéricas dos personalizados; texto não entra', () => {
    // random() = 0 sempre escolhe a primeira face.
    const result = rollDice({ 'custom:7': 1, 'custom:8': 2 }, dice, () => 0);
    expect(result.groups).toEqual([
      { label: 'Cores', values: ['Azul'], summable: true },
      { label: 'Bônus', values: ['+2', '+2'], summable: true },
    ]);
    expect(result.total).toBe(4);
  });

  it('não tem soma quando nada sorteado é numérico', () => {
    expect(rollDice({ coin: 3 }, dice, seededRandom(2)).total).toBeNull();
    expect(rollDice({ 'custom:7': 2 }, dice, seededRandom(2)).total).toBeNull();
  });

  it('nada selecionado gera resultado vazio', () => {
    expect(rollDice({}, dice)).toEqual({ groups: [], total: null });
  });
});

describe('formatação', () => {
  it('monta a linha do resultado', () => {
    expect(
      formatRoll([
        { label: 'd20', values: ['14'], summable: true },
        { label: 'd6', values: ['3', '5'], summable: true },
        { label: 'Moeda', values: ['Cara'], summable: false },
      ]),
    ).toBe('d20: 14 · d6: 3, 5 · Moeda: Cara');
  });

  it('reconhece faces numéricas inteiras', () => {
    expect(numericFace(' 3 ')).toBe(3);
    expect(numericFace('-1')).toBe(-1);
    expect(numericFace('+2')).toBe(2);
    expect(numericFace('2,5')).toBeNull();
    expect(numericFace('Cara')).toBeNull();
  });
});

describe('validateCustomDie (RF-06.12)', () => {
  const faces = ['A', 'B'];

  it('aceita nome único e faces preenchidas', () => {
    expect(validateCustomDie({ name: ' Cores ', faces }, ['Bônus'])).toBeNull();
  });

  it('exige nome não vazio, curto e sem repetir (nem dados padrão)', () => {
    expect(validateCustomDie({ name: '  ', faces }, [])).toBe('nameEmpty');
    expect(validateCustomDie({ name: 'x'.repeat(21), faces }, [])).toBe('nameTooLong');
    expect(validateCustomDie({ name: 'bonus', faces }, ['Bônus'])).toBe('nameDuplicate');
    expect(validateCustomDie({ name: 'D6', faces }, [])).toBe('nameDuplicate');
    expect(validateCustomDie({ name: 'moeda', faces }, [])).toBe('nameDuplicate');
    expect(validateCustomDie({ name: 'jogadores', faces }, [])).toBe('nameDuplicate');
  });

  it('exige de 2 a 50 faces, todas preenchidas', () => {
    expect(validateCustomDie({ name: 'X', faces: ['A'] }, [])).toBe('tooFewFaces');
    expect(validateCustomDie({ name: 'X', faces: Array(51).fill('A') }, [])).toBe('tooManyFaces');
    expect(validateCustomDie({ name: 'X', faces: ['A', ' '] }, [])).toBe('faceEmpty');
    expect(validateCustomDie({ name: 'X', faces: ['A', 'b'.repeat(21)] }, [])).toBe('faceTooLong');
  });

  it('redimensiona faces preservando as escritas', () => {
    expect(resizeFaces(['A', 'B', 'C'], 2)).toEqual(['A', 'B']);
    expect(resizeFaces(['A'], 3)).toEqual(['A', '', '']);
  });
});

describe('summarizeGroup (RF-06.10)', () => {
  it('com um valor só não resume', () => {
    expect(summarizeGroup({ label: 'd6', values: ['3'], summable: true })).toBeNull();
  });

  it('soma o tipo e aponta o maior e o menor valor', () => {
    expect(summarizeGroup({ label: 'd6', values: ['2', '6', '2', '4'], summable: true })).toEqual({
      sum: 14,
      counts: null,
      highest: 6,
      lowest: 2,
    });
  });

  it('não destaca quando todos os valores são iguais', () => {
    expect(summarizeGroup({ label: 'd6', values: ['5', '5'], summable: true })).toEqual({
      sum: 10,
      counts: null,
      highest: null,
      lowest: null,
    });
  });

  it('conta as faces da moeda e de dados de texto, da mais frequente para a menos', () => {
    expect(
      summarizeGroup({ label: 'Moeda', values: ['Coroa', 'Cara', 'Cara'], summable: false }),
    ).toEqual({
      sum: null,
      counts: [
        { face: 'Cara', count: 2 },
        { face: 'Coroa', count: 1 },
      ],
      highest: null,
      lowest: null,
    });
  });

  it('em dado personalizado misto, soma e destaca só as faces numéricas', () => {
    expect(
      summarizeGroup({ label: 'Bônus', values: ['+2', 'Nada', '-1'], summable: true }),
    ).toEqual({ sum: 1, counts: null, highest: 2, lowest: -1 });
  });
});

describe('dado Número (RF-06.13)', () => {
  it('sorteia inteiros dentro do intervalo, com os extremos', () => {
    const all = availableDice([], [], { min: -2, max: 2 });
    const seen = new Set<string>();
    const random = seededRandom(5);
    for (let i = 0; i < 200; i++) {
      const [group] = rollDice({ number: 1 }, all, random).groups;
      seen.add(group.values[0]);
    }
    expect([...seen].sort()).toEqual(['-1', '-2', '0', '1', '2']);
  });

  it('entra na soma e "De" maior que "Até" troca os extremos', () => {
    const all = availableDice([], [], { min: 10, max: 5 });
    expect(all.find((d) => d.key === 'number')!.range).toEqual({ min: 5, max: 10 });
    const result = rollDice({ number: 3 }, all, () => 0.999);
    expect(result.groups[0].values).toEqual(['10', '10', '10']);
    expect(result.total).toBe(30);
  });

  it('com De igual a Até sempre sai o mesmo número', () => {
    const all = availableDice([], [], { min: 7, max: 7 });
    expect(rollDice({ number: 2 }, all, Math.random).groups[0].values).toEqual(['7', '7']);
  });

  it('aceita só inteiros dentro do limite', () => {
    expect(parseRangeBound(' -15 ')).toBe(-15);
    expect(parseRangeBound('+3')).toBe(3);
    expect(parseRangeBound('1.5')).toBeNull();
    expect(parseRangeBound('')).toBeNull();
    expect(parseRangeBound('-')).toBeNull();
    expect(parseRangeBound(String(MAX_NUMBER_ABS + 1))).toBeNull();
  });
});

describe('dado Letra (RF-06.14)', () => {
  it('tem as 26 letras, sem Ç, e não entra na soma', () => {
    expect(LETTER_DIE.faces).toHaveLength(26);
    expect(LETTER_DIE.faces).not.toContain('Ç');
    const result = rollDice({ letter: 2, d4: 1 }, availableDice([]), seededRandom(1));
    const letters = result.groups.find((g) => g.label === 'Letra')!;
    for (const v of letters.values) expect(v).toMatch(/^[A-Z]$/);
    expect(result.total).toBe(Number(result.groups.find((g) => g.label === 'd4')!.values[0]));
  });

  it('Número e Letra são nomes reservados para dados personalizados', () => {
    expect(validateCustomDie({ name: 'numero', faces: ['1', '2'] }, [])).toBe('nameDuplicate');
    expect(validateCustomDie({ name: 'Letra', faces: ['1', '2'] }, [])).toBe('nameDuplicate');
  });
});

it('guarda a identidade de cada jogador sorteado (RF-01.15)', () => {
  const types = availableDice([], ['Ana', 'Bia'], undefined, [21, 4]);
  expect(rollDice({ players: 2 }, types, () => 0.9)).toEqual({
    total: null,
    groups: [{ label: 'Jogadores', values: ['Bia', 'Bia'], summable: false, playerIds: [4, 4] }],
  });
});

describe('origem de jogadas antigas (RF-06.11)', () => {
  it('reconhece o giro da roleta: um grupo, um valor, não somável e rótulo "Roleta ("', () => {
    const spin = { label: 'Roleta (Letras)', values: ['K'], summable: false };
    expect(inferRollKind([spin])).toBe('wheel');
    expect(inferRollKind([{ ...spin, summable: true }])).toBe('dice');
    expect(inferRollKind([{ ...spin, values: ['K', 'L'] }])).toBe('dice');
    expect(inferRollKind([spin, spin])).toBe('dice');
    expect(inferRollKind([{ label: 'Moeda', values: ['Cara'], summable: false }])).toBe('dice');
  });
});
