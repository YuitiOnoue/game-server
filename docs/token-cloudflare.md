# Permissões do token de publicação da Cloudflare

Os [jobs de publicação](../.github/workflows/ci.yml) usam `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no deploy. O job de DEV também consulta os [deploys](https://developers.cloudflare.com/api/workers/deployments/methods/list/) e a [versão ativa](https://developers.cloudflare.com/api/workers/versions/methods/get/) do Worker antes de enviar o build. Cada [Worker](../wrangler.jsonc) serve os arquivos estáticos e a sala com Durable Objects em `workers.dev`.

## Conferência no painel da Cloudflare

- [ ] Identifique o token usado na publicação pelo nome e pela conta, sem copiar seu valor para logs, issues ou PRs.
- [ ] Confira se os recursos se limitam à conta indicada por `CLOUDFLARE_ACCOUNT_ID`. Evite conceder acesso a todas as contas.
- [ ] Para a [publicação do Worker](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/), confira a permissão de conta **Workers Scripts — Edit** (`Workers Scripts Write` na API). Restrinja aos Workers `auxiliar-jogos` e `auxiliar-jogos-dev` se o painel permitir e valide a publicação com esse escopo.
- [ ] Revise cada permissão adicional. A configuração atual não gerencia DNS, rotas de zona, Pages, KV, R2 ou D1. O SQLite das salas pertence ao Durable Object. A publicação não precisa administrar usuários ou tokens.
- [ ] Se precisar trocar o token, atualize o segredo `CLOUDFLARE_API_TOKEN` no GitHub. Confira o resultado de `deploy-dev` na próxima publicação e de `deploy-web` no release, abra a página e teste a criação de uma sala. Revogue o token antigo após validar a troca. Se houver falha de autorização, confira qual operação foi recusada antes de ampliar o acesso.
