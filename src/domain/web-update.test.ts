import { createUpdateNoticeState, isSafeHostUpdateRoute, updateCheckMessage } from './web-update';

describe('RF-15.8: estado de atualizações web', () => {
  test('distingue builds e ignora fechamento de um aviso anterior', () => {
    const state = createUpdateNoticeState<object>();
    const v2 = {};
    const v3 = {};
    expect(state.getVisible()).toBe(0);
    state.setPending(v2, false);
    const first = state.getVisible();
    expect(first).toBeGreaterThan(0);
    state.dismiss(first);
    state.setPending(v2, false);
    expect(state.getVisible()).toBe(0);
    state.setPending(v3, false);
    const second = state.getVisible();
    expect(second).toBeGreaterThan(first);
    state.dismiss(first);
    expect(state.getVisible()).toBe(second);
    state.dismiss(second);
    expect(state.getVisible()).toBe(0);
  });

  test('uma aba temporária também recebe aviso de recarga', () => {
    const state = createUpdateNoticeState<object>();
    state.setPending(null, true);
    expect(state.getVisible()).toBeGreaterThan(0);
    state.dismiss(state.getVisible());
    state.setPending(null, true);
    expect(state.getVisible()).toBe(0);
  });

  test('consulta preserva retorno de erro e preparação mesmo com versão pronta', () => {
    expect(updateCheckMessage('error', true)).toContain('Não foi possível');
    expect(updateCheckMessage('offline', true)).toContain('internet');
    expect(updateCheckMessage('preparing', true)).toContain('Preparando');
    expect(updateCheckMessage('checking', true)).toContain('Buscando');
    expect(updateCheckMessage('current', false)).toContain('mais recente');
    expect(updateCheckMessage('available', true)).toBeNull();
  });

  test('partidas e formulários não são rotas seguras', () => {
    expect(isSafeHostUpdateRoute('/')).toBe(true);
    expect(isSafeHostUpdateRoute('/novidades')).toBe(true);
    expect(isSafeHostUpdateRoute('/sessoes')).toBe(true);
    expect(isSafeHostUpdateRoute('/ajustes')).toBe(true);
    expect(isSafeHostUpdateRoute('/sessao/1/partida')).toBe(false);
    expect(isSafeHostUpdateRoute('/sessao/nova')).toBe(false);
    expect(isSafeHostUpdateRoute('/feedback')).toBe(false);
  });
});
