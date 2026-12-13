let temporary = false;

/** Protege a aba desde o início da abertura do banco temporário (RF-15.13). */
export function setTemporaryDatabase(open: boolean) {
  temporary = open;
}

export function hasTemporaryDatabase(): boolean {
  return temporary;
}
