import {
  confirmSecretOrder,
  createSecretOrder,
  pendingSecretOrderPlayers,
  revealSecretOrderNumber,
  setSecretOrder,
  swapSecretOrder,
  type SecretOrderRound,
} from '../ordem-secreta';
import { seededRandom } from '../random';
import { continuaSemHost, momentoDaTela } from './jogada';
import { lerTelaConvidado } from './lobby';
import { confirmarOrdemPelaSala, telaOrdemSecreta } from './ordem-secreta';

const codigo = 'ABCDE';
const rodada = 7;
const jogadores = [
  { id: 10, name: 'Ana' },
  { id: 20, name: 'Bia' },
  { id: 30, name: 'Caio' },
];

function distribuir(): SecretOrderRound {
  return {
    ...createSecretOrder(jogadores, 'Sons da cidade', seededRandom(27), true)!,
    online: { roomCode: codigo, seen: [] },
  };
}

function confirmar(state: SecretOrderRound, id: number) {
  return confirmarOrdemPelaSala(state, codigo, rodada, id, {
    acao: 'ordem-secreta-vi',
    rodada,
  });
}

test('ORD-05: cada aparelho recebe o próprio segredo, e quem entra depois espera', () => {
  const state = distribuir();
  for (const jogador of state.players) {
    const tela = telaOrdemSecreta(rodada, state, jogador.id);
    expect(tela?.fase).toEqual({
      tipo: 'distribuir',
      numero: jogador.number,
      visto: false,
      faltam: 3,
    });
    expect(lerTelaConvidado(tela)).toEqual(tela);
    expect(continuaSemHost(tela!)).toBe(true);
    expect(momentoDaTela(tela)).toBe('ordem-secreta:7');
  }
  expect(telaOrdemSecreta(rodada, state, 99)).toBeNull();
});

test('ORD-05: confirma por jogador, na rodada e sala certas, uma vez e em qualquer ordem', () => {
  const state = distribuir();
  const dados = { acao: 'ordem-secreta-vi', rodada, jogador: 10 };
  expect(confirmarOrdemPelaSala(state, 'FGHJK', rodada, 20, dados)).toBe(state);
  expect(confirmarOrdemPelaSala(state, codigo, rodada + 1, 20, dados)).toBe(state);
  expect(confirmar(state, 99)).toBe(state);

  const uma = confirmarOrdemPelaSala(state, codigo, rodada, 20, dados);
  expect(uma.online?.seen).toEqual([20]);
  expect(confirmar(uma, 20)).toBe(uma);
  expect(pendingSecretOrderPlayers(uma)).toEqual([state.players[0], state.players[2]]);
  const tela = telaOrdemSecreta(rodada, uma, 20);
  expect(tela?.fase).toMatchObject({ visto: true, faltam: 2 });
  expect(momentoDaTela(tela)).toBeNull();
  const todas = confirmar(confirmar(uma, 10), 30);
  expect(todas.phase).toBe('ordenar');
  expect(confirmar(todas, 20)).toBe(todas);
});

test('ORD-05: vê a ordem, o prefixo revelado, a troca e o resultado sem expor números antes da hora', () => {
  const ordering = jogadores.reduce((state, { id }) => confirmar(state, id), distribuir());
  const proposed = setSecretOrder(ordering, [1, 0, 2]);
  expect(telaOrdemSecreta(rodada, proposed, 30)?.fase).toEqual({
    tipo: 'ordenar',
    numero: proposed.players[2].number,
    ordem: [
      { id: 20, nome: 'Bia' },
      { id: 10, nome: 'Ana' },
      { id: 30, nome: 'Caio' },
    ],
  });
  const first = revealSecretOrderNumber(confirmSecretOrder(proposed), 0);
  const swapped = swapSecretOrder(first, 1, 2);
  expect(telaOrdemSecreta(rodada, swapped, 30)?.fase).toEqual({
    tipo: 'revelar',
    numero: swapped.players[2].number,
    ordem: [
      { id: 20, nome: 'Bia', numero: swapped.players[1].number },
      { id: 30, nome: 'Caio' },
      { id: 10, nome: 'Ana' },
    ],
  });
  const finished = revealSecretOrderNumber(revealSecretOrderNumber(swapped, 1), 2);
  const result = telaOrdemSecreta(rodada, finished, 30);
  expect(result?.fase.tipo).toBe('fim');
  expect(lerTelaConvidado(result)).toEqual(result);
  expect(JSON.stringify(result)).toEqual(expect.stringContaining('"venceu"'));
});
