import {
  ALFABETO_CODIGO,
  MAX_BYTES_CONVIDADO,
  MAX_BYTES_HOST,
  TAMANHO_CODIGO,
  VERSAO_PROTOCOLO,
  bytesUtf8,
  chaveDeBytes,
  chaveValida,
  codigoDeBytes,
  idPublicoDeHash,
  lerMensagemDaSala,
  lerMensagemParaSala,
  maxBytes,
  normalizarCodigo,
} from './protocolo';

const CHAVE = 'a'.repeat(32);
const APARELHO = '0123456789ab';

describe('código da sala (RF-14.2)', () => {
  it('tem 32 símbolos sem 0, O, 1 e I', () => {
    expect(ALFABETO_CODIGO).toHaveLength(32);
    expect(new Set(ALFABETO_CODIGO).size).toBe(32);
    for (const s of '0O1I') expect(ALFABETO_CODIGO).not.toContain(s);
  });

  it('usa um byte por símbolo', () => {
    expect(codigoDeBytes(new Uint8Array([0, 1, 31, 32, 255]))).toBe('23Z2Z');
    const codigo = codigoDeBytes(new Uint8Array(TAMANHO_CODIGO).fill(200));
    expect(codigo).toHaveLength(TAMANHO_CODIGO);
    expect(normalizarCodigo(codigo)).toBe(codigo);
  });

  it('recusa bytes de menos', () => {
    expect(() => codigoDeBytes(new Uint8Array(2))).toThrow();
  });

  it('aceita o código digitado com minúsculas, espaços e hífen', () => {
    expect(normalizarCodigo(' k7q-m2 ')).toBe('K7QM2');
    expect(normalizarCodigo('k7 qm2')).toBe('K7QM2');
  });

  it('recusa tamanho errado e símbolos fora do alfabeto', () => {
    expect(normalizarCodigo('K7QM')).toBeNull();
    expect(normalizarCodigo('K7QM22')).toBeNull();
    expect(normalizarCodigo('K7QM0')).toBeNull();
    expect(normalizarCodigo('K7QMI')).toBeNull();
    expect(normalizarCodigo('K7QMÇ')).toBeNull();
  });
});

describe('chaves e id público (RF-14.9, RF-14.13)', () => {
  it('chave é hexadecimal de 32 caracteres', () => {
    const chave = chaveDeBytes(new Uint8Array(16).fill(171));
    expect(chave).toBe('ab'.repeat(16));
    expect(chaveValida(chave)).toBe(true);
    expect(chaveValida('AB'.repeat(16))).toBe(false);
    expect(chaveValida('ab'.repeat(15))).toBe(false);
    expect(chaveValida(42)).toBe(false);
  });

  it('id público usa os 6 primeiros bytes do hash', () => {
    expect(idPublicoDeHash(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toBe('010203040506');
  });
});

describe('mensagens para a sala', () => {
  const ler = lerMensagemParaSala;

  it('aparelho novo só pode se apresentar', () => {
    expect(
      ler(JSON.stringify({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: CHAVE }), 'novo'),
    ).toEqual({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: CHAVE });
    const nova = 'c'.repeat(32);
    expect(ler(JSON.stringify({ t: 'ola-host', v: 1, chave: CHAVE, nova }), 'novo')).toEqual({
      t: 'ola-host',
      v: 1,
      chave: CHAVE,
      nova,
    });
    expect(
      ler(JSON.stringify({ t: 'ola-host', v: 1, chave: CHAVE, nova: 'x' }), 'novo'),
    ).toBeNull();
    expect(
      ler(JSON.stringify({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: CHAVE }), 'novo'),
    ).toEqual({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: CHAVE });
    expect(ler(JSON.stringify({ t: 'enviar', dados: 1 }), 'novo')).toBeNull();
    expect(ler(JSON.stringify({ t: 'fechar' }), 'novo')).toBeNull();
    expect(ler(JSON.stringify({ t: 'sair' }), 'novo')).toBeNull();
  });

  it('recusa outra versão do protocolo e chave malformada', () => {
    expect(ler(JSON.stringify({ t: 'ola-host', v: 99, chave: CHAVE }), 'novo')).toBeNull();
    expect(ler(JSON.stringify({ t: 'ola-host', v: 1, chave: 'x' }), 'novo')).toBeNull();
  });

  it('host manda para um aparelho, desliga e fecha', () => {
    expect(ler(JSON.stringify({ t: 'para', aparelho: APARELHO, dados: { a: 1 } }), 'host')).toEqual(
      { t: 'para', aparelho: APARELHO, dados: { a: 1 } },
    );
    expect(ler(JSON.stringify({ t: 'desligar', aparelho: APARELHO }), 'host')).toEqual({
      t: 'desligar',
      aparelho: APARELHO,
    });
    expect(ler(JSON.stringify({ t: 'fechar' }), 'host')).toEqual({ t: 'fechar' });
    expect(ler(JSON.stringify({ t: 'eco', dados: 1 }), 'host')).toEqual({ t: 'eco', dados: 1 });
    expect(ler(JSON.stringify({ t: 'eco' }), 'host')).toBeNull();
    expect(ler(JSON.stringify({ t: 'para', aparelho: 'x', dados: 1 }), 'host')).toBeNull();
    expect(ler(JSON.stringify({ t: 'para', aparelho: APARELHO }), 'host')).toBeNull();
    expect(ler(JSON.stringify({ t: 'enviar', dados: 1 }), 'host')).toBeNull();
    expect(ler(JSON.stringify({ t: 'sair' }), 'host')).toBeNull();
  });

  it('convidado manda dados ao host e pode sair da sala', () => {
    expect(ler(JSON.stringify({ t: 'enviar', dados: 'voto' }), 'convidado')).toEqual({
      t: 'enviar',
      dados: 'voto',
    });
    expect(ler(JSON.stringify({ t: 'sair' }), 'convidado')).toEqual({ t: 'sair' });
    expect(ler(JSON.stringify({ t: 'fechar' }), 'convidado')).toBeNull();
    expect(ler(JSON.stringify({ t: 'eco', dados: 1 }), 'convidado')).toBeNull();
    expect(
      ler(JSON.stringify({ t: 'para', aparelho: APARELHO, dados: 1 }), 'convidado'),
    ).toBeNull();
    expect(ler(JSON.stringify({ t: 'ola-host', v: 1, chave: CHAVE }), 'convidado')).toBeNull();
  });

  it('recusa texto que não é objeto JSON', () => {
    expect(ler('não é json', 'host')).toBeNull();
    expect(ler('[]', 'host')).toBeNull();
    expect(ler('null', 'host')).toBeNull();
    expect(ler('"fechar"', 'host')).toBeNull();
  });

  it('limite de tamanho maior para o host', () => {
    expect(maxBytes('host')).toBe(MAX_BYTES_HOST);
    expect(maxBytes('convidado')).toBe(MAX_BYTES_CONVIDADO);
    expect(maxBytes('novo')).toBe(MAX_BYTES_CONVIDADO);
    expect(bytesUtf8('ação')).toBe(6);
  });
});

describe('mensagens da sala', () => {
  const ler = lerMensagemDaSala;

  it('lê as mensagens conhecidas', () => {
    expect(ler(JSON.stringify({ t: 'pronto-host', aparelhos: [APARELHO] }))).toEqual({
      t: 'pronto-host',
      aparelhos: [APARELHO],
    });
    expect(ler(JSON.stringify({ t: 'pronto-convidado', aparelho: APARELHO, host: true }))).toEqual({
      t: 'pronto-convidado',
      aparelho: APARELHO,
      host: true,
    });
    expect(ler(JSON.stringify({ t: 'entrou', aparelho: APARELHO }))).toEqual({
      t: 'entrou',
      aparelho: APARELHO,
    });
    expect(ler(JSON.stringify({ t: 'de', aparelho: APARELHO, dados: 2 }))).toEqual({
      t: 'de',
      aparelho: APARELHO,
      dados: 2,
    });
    expect(ler(JSON.stringify({ t: 'eco', dados: 3 }))).toEqual({ t: 'eco', dados: 3 });
    expect(ler(JSON.stringify({ t: 'dados', dados: null }))).toEqual({ t: 'dados', dados: null });
    expect(ler(JSON.stringify({ t: 'host', conectado: false }))).toEqual({
      t: 'host',
      conectado: false,
    });
  });

  it('ignora o que não conhece', () => {
    expect(ler(JSON.stringify({ t: 'outra' }))).toBeNull();
    expect(ler(JSON.stringify({ t: 'pronto-host', aparelhos: ['x'] }))).toBeNull();
    expect(ler(JSON.stringify({ t: 'host', conectado: 'sim' }))).toBeNull();
    expect(ler('{')).toBeNull();
  });
});
