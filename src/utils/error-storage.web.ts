/** Fila de erros a enviar (RNF-13): fora do banco do app, que pode ser justamente o que falhou. */
export const errorStorage = {
  read: (key: string): string | null => localStorage.getItem(key),
  write: (key: string, value: string): void => localStorage.setItem(key, value),
};
