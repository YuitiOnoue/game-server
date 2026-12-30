/** RF-14.13: conferências básicas dos dados que chegam pela sala, antes de cada jogo ler os seus. */

export const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

export const inteiro = (valor: unknown): valor is number => Number.isSafeInteger(valor);

export const natural = (valor: unknown): valor is number => inteiro(valor) && valor >= 0;

export const textos = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.every((item) => typeof item === 'string');
