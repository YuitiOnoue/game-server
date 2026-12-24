import { seededRandom } from '../random';
import { clearRoles, dealRoles, markSeen, revealRoles } from '../secret-roles';
import {
  lerMensagemFuncoes,
  lerTelaFuncoes,
  mensagemFuncoes,
  telaFuncoes,
} from './funcoes-secretas';

const players = ['Ana', 'Bia', 'Caio'].map((name, i) => ({ id: i + 1, name }));
const config = {
  roles: [
    { name: 'Lobisomem', count: 1 },
    { name: 'Vidente', count: 1 },
  ],
  rest: 'Aldeão',
};
const dealt = dealRoles(config, players, seededRandom(1), 7);
const role = (id: number) => dealt.players.find((p) => p.id === id)!.role;
const viaRede = (tela: object) => lerTelaFuncoes(JSON.parse(JSON.stringify(tela)));

describe('funções secretas nos aparelhos (RF-07.8)', () => {
  it('cada um recebe só a própria função, com ou sem os outros terem visto (RF-14.8)', () => {
    let state = markSeen(dealt, 2);
    const tela = telaFuncoes(state, 2, { 2: 4 })!;
    expect(tela).toEqual({
      tela: 'funcoes-secretas',
      nome: 'Bia',
      cor: 4,
      distribuicao: 7,
      fase: { tipo: 'ver', funcao: role(2), visto: true, prontos: false },
    });
    expect(viaRede(tela)).toEqual(tela);
    expect(JSON.stringify(tela)).not.toContain(role(1));
    expect(JSON.stringify(tela)).not.toContain(role(3));

    for (const id of [1, 3]) state = markSeen(state, id);
    expect(telaFuncoes(state, 2)!.fase).toMatchObject({ visto: true, prontos: true });
  });

  it('mostra as de todos só depois de o host mostrar', () => {
    const state = revealRoles([1, 2, 3].reduce(markSeen, dealt));
    const tela = telaFuncoes(state, 2, { 1: 0 })!;
    expect(tela.fase).toEqual({
      tipo: 'todas',
      funcoes: players.map(({ id, name }) => ({
        id,
        nome: name,
        funcao: role(id),
        ...(id === 1 && { cor: 0 }),
      })),
    });
    expect(viaRede(tela)).toEqual(tela);
  });

  it('não tem tela para quem entrou depois nem depois de encerrar', () => {
    expect(telaFuncoes(dealt, 9)).toBeNull();
    expect(telaFuncoes(clearRoles(dealt), 2)).toBeNull();
  });

  it('confere o que chega dos dois lados', () => {
    expect(lerMensagemFuncoes(mensagemFuncoes(7))).toEqual({ acao: 'funcoes-vi', distribuicao: 7 });
    for (const dados of [null, {}, { acao: 'funcoes-vi' }, { acao: 'x', distribuicao: 1 }]) {
      expect(lerMensagemFuncoes(dados)).toBeNull();
    }
    const base = { tela: 'funcoes-secretas', nome: 'Bia', distribuicao: 1 };
    for (const fase of [
      null,
      { tipo: 'ver', funcao: 'Vidente', visto: true },
      { tipo: 'todas', funcoes: [{ id: 1, nome: 'Ana' }] },
      { tipo: 'outra' },
    ]) {
      expect(viaRede({ ...base, fase })).toBeNull();
    }
  });
});
