import { jogoDaTela, lerJogoEscolhido } from './jogo-da-tela';
import { lerTelaConvidado, type TelaConvidado } from './lobby';

const jogoDe = (tela: object) => jogoDaTela(tela as TelaConvidado);

describe('jogo da tela do convidado (RF-14.17)', () => {
  it('reconhece as telas de cada jogo', () => {
    expect(jogoDe({ tela: 'impostor-votar' })).toBe('impostor');
    expect(jogoDe({ tela: 'palavra-proibida-escrever' })).toBe('palavra-proibida');
    expect(jogoDe({ tela: 'palavra-proibida' })).toBe('palavra-proibida');
    expect(jogoDe({ tela: 'palavra-proibida', mimica: { alvo: null } })).toBe('mimica');
    expect(jogoDe({ tela: 'palavra-proibida-escrever', mimica: true })).toBe('mimica');
    expect(jogoDe({ tela: 'adivinhe-a-frase-perolas' })).toBe('adivinhe-a-frase');
    for (const tela of ['stop', 'quem-sou-eu', 'funcoes-secretas', 'meu-top-5']) {
      expect(jogoDe({ tela })).toBe(tela);
    }
  });

  it('na espera, só a distribuição do Impostor é um jogo começado', () => {
    const papel = { tipo: 'papel', viu: true, vistos: 1, total: 3 };
    expect(jogoDe({ tela: 'espera', nome: 'Bia', andamento: papel })).toBe('impostor');
    expect(jogoDe({ tela: 'impostor-placar', scores: [], andamento: papel })).toBe('impostor');
    expect(jogoDe({ tela: 'espera', nome: 'Bia', jogo: 'stop' })).toBeNull();
    for (const tela of ['nome', 'campainha', 'palavras', 'partida-compartilhada', 'passar-host']) {
      expect(jogoDe({ tela })).toBeNull();
    }
  });

  it('o Local secreto tem a própria descrição, do papel ao resultado (LOC-09)', () => {
    const papel = { tipo: 'papel', viu: true, vistos: 1, total: 4, localSecreto: true };
    const espera = lerTelaConvidado({ tela: 'espera', nome: 'Bia', andamento: papel });
    const votou = lerTelaConvidado({ tela: 'impostor-votou', nome: 'Bia', localSecreto: true });
    expect([espera, votou].map((tela) => jogoDaTela(tela!))).toEqual([
      'local-secreto',
      'local-secreto',
    ]);
    const escolhido = { tela: 'espera', nome: 'Bia', jogo: 'local-secreto' };
    expect(lerTelaConvidado(escolhido)).toEqual(escolhido);
  });

  it('lê o jogo escolhido na espera e no placar e ignora um desconhecido', () => {
    const espera = { tela: 'espera', nome: 'Bia' };
    expect(lerTelaConvidado({ ...espera, jogo: 'stop' })).toEqual({ ...espera, jogo: 'stop' });
    expect(lerTelaConvidado({ ...espera, jogo: 'jogo-novo' })).toEqual(espera);
    const placar = { tela: 'impostor-placar', scores: [] };
    expect(lerTelaConvidado({ ...placar, jogo: 'stop' })).toEqual({ ...placar, jogo: 'stop' });
    expect(lerJogoEscolhido({ jogo: 'stop' })).toEqual({});
  });
});
