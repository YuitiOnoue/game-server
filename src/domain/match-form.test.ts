import {
  configFromForm,
  DEFAULT_MATCH_TIMER,
  endValueOf,
  formFromConfig,
  freeMatchForm,
  formError,
  matchFormSnapshot,
  matchSummary,
  sameRules,
  settingsChangeFromForm,
} from './match-form';
import { DEFAULT_MATCH_CONFIG, EXAMPLE_PRESETS, FREE_MATCH_CONFIG } from './preset';

describe('configuração compartilhada da partida (RF-10.4, RF-10.5, RF-10.11)', () => {
  const form = formFromConfig(DEFAULT_MATCH_CONFIG, 'list');

  it.each(['1', '9999'])('aceita a meta %s e a preserva nos dois formulários', (endValue) => {
    const edit = { ...form, endType: 'score' as const, endValue };
    expect(configFromForm(edit).scoring.win.end).toEqual({
      type: 'score',
      target: Number(endValue),
    });
    expect(settingsChangeFromForm('player', edit)?.end).toEqual({
      type: 'score',
      target: Number(endValue),
    });
  });

  it.each(['', '0', '10000', '1.5', 'a12', '2a'])('recusa a meta inválida %p', (endValue) => {
    const edit = { ...form, endType: 'rounds' as const, endValue };
    expect(endValueOf(edit)).toBeNull();
    expect(settingsChangeFromForm('player', edit)).toBeNull();
  });

  it('preserva o fim manual, os atalhos e o padrão do timer desligado', () => {
    const edit = { ...form, shortcuts: ['dados', 'timer'] as const };
    const config = configFromForm({ ...edit, shortcuts: [...edit.shortcuts] });
    expect(config.scoring.win.end).toEqual({ type: 'manual' });
    expect(config.shortcuts).toEqual(edit.shortcuts);
    expect(config.timer).toBeUndefined();
    expect(formFromConfig(config, 'list').timer).toEqual(DEFAULT_MATCH_TIMER);
  });

  it('descarta regras no modo sem turno e deixa pontuar por jogador com vez por time', () => {
    const edit = { ...form, timerOn: true, reverse: true, hitOn: true, offerCloseRound: true };
    const none = configFromForm({ ...edit, turnUnit: 'none' });
    const team = configFromForm({ ...edit, turnUnit: 'team' });
    expect(none.rules.reverse).toBe(false);
    expect(none.timer).toBeUndefined();
    expect(none.offerCloseRound).toBeUndefined();
    expect(team.scoring.by).toBe('player');
    expect(team.hitPoints).toBeUndefined();
    expect(settingsChangeFromForm('none', edit)).toEqual({ adjustOnClose: false });
  });

  it('ignora mudanças visuais e preserva a configuração significativa de presets antigos', () => {
    const { match, order } = EXAMPLE_PRESETS[0].config;
    const old = formFromConfig(
      { ...match, shortcuts: ['dados', 'palavras'], adjustOnClose: undefined },
      order,
    );
    expect(matchFormSnapshot({ ...old, shortcuts: ['palavras', 'dados'] })).toEqual(
      matchFormSnapshot(old),
    );
    expect(matchFormSnapshot({ ...old, shortcuts: ['dados'] })).not.toEqual(matchFormSnapshot(old));
    expect(matchFormSnapshot({ ...old, turnUnit: 'team' })).not.toEqual(matchFormSnapshot(old));
    const reloaded = formFromConfig(configFromForm(old), order);
    expect(matchFormSnapshot(reloaded)).toEqual(matchFormSnapshot(old));
    expect(matchFormSnapshot({ ...old, adjustOnClose: true })).not.toEqual(matchFormSnapshot(old));
  });
});

describe('resumo das regras (RF-10.16)', () => {
  const form = formFromConfig(FREE_MATCH_CONFIG, 'list');

  it('diz a vez, quem vence e o fim', () => {
    expect(matchSummary(form)).toBe('Por jogador · maior vence · fim manual');
    const [truco, , copas] = EXAMPLE_PRESETS.map(({ config }) =>
      matchSummary(formFromConfig(config.match, config.order)),
    );
    expect(truco).toBe('Sem turno · placar por time · maior vence · até 12 pontos');
    expect(copas).toBe('Por jogador · menor vence · até 100 pontos');
  });

  it('só mostra o placar quando ele não acompanha a vez', () => {
    expect(matchSummary({ ...form, turnUnit: 'teamRotation', scoreBy: 'team' })).toBe(
      'Por time com rodízio · maior vence · fim manual',
    );
    expect(matchSummary({ ...form, scoreBy: 'team' })).toMatch(/^Por jogador · placar por time/);
  });

  it.each([
    [45, '45 s'],
    [60, '1 min'],
    [90, '1 min 30 s'],
  ])('mostra o timer de %i segundos', (seconds, label) => {
    const timer = { ...form.timer, seconds };
    expect(matchSummary({ ...form, timerOn: true, timer })).toMatch(
      new RegExp(`timer de ${label}$`),
    );
    // Sem turno não há timer por turno (RF-03.8).
    expect(matchSummary({ ...form, turnUnit: 'none', timerOn: true, timer })).not.toMatch(/timer/);
  });

  it.each([
    ['score', '1', 'até 1 ponto'],
    ['score', '', 'até atingir pontos'],
    ['rounds', '1', '1 rodada'],
    ['rounds', '5', '5 rodadas'],
    ['rounds', '', 'por rodadas'],
  ] as const)('fim por %s com a meta %p', (endType, endValue, label) => {
    expect(
      matchSummary({ ...form, endType, endValue })
        .split(' · ')
        .at(-1),
    ).toBe(label);
  });

  it('compara só o que vale na partida', () => {
    // A duração de um timer desligado não conta; a ordem conta.
    expect(sameRules(form, { ...form, timer: { ...form.timer, seconds: 10 } })).toBe(true);
    expect(sameRules(form, { ...form, order: 'shuffle' })).toBe(false);
  });
});

test('RF-10.16: retoma regras da Partida livre sem a mesa antiga', () => {
  const legacy = EXAMPLE_PRESETS.find((preset) => preset.name === 'Fodinha 2')!.config;
  const form = freeMatchForm(legacy)!;
  expect(form.table).toBeUndefined();
  expect(formError(form)).toBeNull();
  expect(configFromForm(form).table).toBeUndefined();
  expect(form.turnUnit).toBe('none');
  expect(form.order).toBe(legacy.order);
  expect(legacy.match.table?.components).toHaveLength(3);
  expect(formFromConfig(legacy.match, legacy.order).table).toEqual(legacy.match.table);
});
