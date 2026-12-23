import {
  configFromForm,
  DEFAULT_MATCH_TIMER,
  endValueOf,
  formFromConfig,
  matchFormSnapshot,
  settingsChangeFromForm,
} from './match-form';
import { DEFAULT_MATCH_CONFIG, EXAMPLE_PRESETS } from './preset';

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
