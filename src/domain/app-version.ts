/**
 * Texto da versão do app mostrado no rodapé da tela inicial (RNF-09).
 * Ex.: "v0.5.0 (build 12)". Sem número de build (prévia web), mostra só a versão.
 */
export function formatAppVersion(
  version: string | null | undefined,
  build: string | null | undefined,
): string | null {
  if (!version) return null;
  return build ? `v${version} (build ${build})` : `v${version}`;
}
