// RF-14.9: recarregar a aba mantém a sala sem expor a chave às outras abas.
export const registroHost = {
  getItemSync: (key: string) => sessionStorage.getItem(key),
  setItemSync: (key: string, value: string) => sessionStorage.setItem(key, value),
  removeItemSync: (key: string) => sessionStorage.removeItem(key),
};
