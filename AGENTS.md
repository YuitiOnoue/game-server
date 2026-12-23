# Auxiliar de Jogos: orientações para quem trabalha no repositório

App mobile em Expo/React Native, com interface e docs em português (PT-BR). Funciona 100% offline no passa e repassa e tem um modo online opcional (RF-14). Estas regras valem para pessoas e agentes de IA (Claude e Codex trabalham aqui ao mesmo tempo). O Codex lê este arquivo direto; o `CLAUDE.md` só importa este arquivo, então não escreva regras no `CLAUDE.md`.

## Documentação

A especificação fica em `docs/requisitos/`. Comece pelo `docs/requisitos/README.md` (índice e registro de IDs), leia o `geral.md` e depois o arquivo da funcionalidade (`funcionalidades/`) ou do jogo (`jogos/`) em que vai trabalhar.

**Cada informação tem um lugar só** (a tabela "Onde fica cada informação" do índice diz qual). Não copie fase, status, listas de telas ou convenções para outro doc: aponte para o lugar certo.

**No mesmo PR que muda o comportamento do app:**

- Atualize o texto do requisito no arquivo da funcionalidade ou do jogo. Uma decisão tomada com o Yuiti vai para "Regras confirmadas", com a data.
- Atualize a coluna **Status** do registro de IDs (`docs/requisitos/README.md`) e, se a fase inteira mudou de status, o roadmap em `geral.md` §7.
- Tela nova ou caminho novo entre telas: atualize o mapa de navegação em `geral.md` §8.
- Comando, script ou pasta nova na raiz: atualize o `README.md`.
- PR `feat`, `fix`, `perf` ou `refactor`: uma linha curta para quem usa o app num fragmento novo em `.changes/`, com `npm run change -- <tipo> "Frase."`. O PR de release leva a linha ao `CHANGELOG.md`, que o app mostra na tela Novidades (RNF-10). Nenhum PR mexe na versão nem no `CHANGELOG.md`; como escrever a linha está no README, "Versionamento".

**Requisito novo:** use o maior número do registro + 1 e adicione a linha no registro no mesmo PR que cria o requisito. Nunca renumere um ID existente; um requisito descartado fica com o status "Descartado". Cite os IDs nos commits e nos comentários do código (ex.: `RF-05.8`).

**Mantenha enxuto:**

- Nada de histórico nos docs ("antes era X", "renumerado em…"): isso fica no git e nos PRs.
- Escreva o requisito como ele é hoje. Item decidido sai de "Itens em aberto".
- Não descreva arquivos um por um: o código já mostra isso.

`npm run check:docs` confere links e âncoras, IDs definidos duas vezes, IDs citados no código ou nos testes que não existem nos docs e arquivos de requisitos fora do registro.

## Convenções de código

- **Regras de jogo em TypeScript puro** em `src/domain/` (sem importar React Native), cada uma com teste unitário ao lado (`*.test.ts`). Isso também permite reaproveitar a lógica na página web do modo online (RF-14).
- **Somente rotas em `src/app/`.** Componentes, hooks e utilitários ficam fora dessa pasta.
- **Banco:** `expo-sqlite` + Drizzle. Altere `src/db/schema.ts` e rode `npm run db:generate` para criar a migração em `drizzle/`. Nunca edite uma migração que já está na `main`. Consulta nova ganha teste de integração em `src/db/__tests__/`, que roda num SQLite em memória com as migrações do app (`src/db/testing/`).
- **Testes de ponta a ponta** rodam na prévia web com Playwright (`e2e/`). Importe `test` e `expect` de `./fixtures`, não de `@playwright/test`: a fixture faz o teste falhar em qualquer erro no console do navegador. Exceção: teste que não abre página, como o `e2e/sala.spec.ts`, importa direto do Playwright. Cada teste começa com o banco vazio. Fluxo de tela novo ganha teste de ponta a ponta.
- **Interface:** textos em PT-BR, preparados para internacionalização futura. Botões grandes, alto contraste e leitura à distância (RNF-06). Tela nova segue um template do [guia de interface](docs/interface.md) (rodapé fixo com `ScreenFooter`, ícones de `src/constants/icons.ts`); mudou uma regra de tela, atualize o guia no mesmo PR.

## Checagens antes de dar a tarefa por pronta ou abrir PR

```bash
npm run lint
npm run format:check  # se falhar: npm run format
npm run typecheck
npm run check:docs
npm run check:changes  # título do PR com tipo (feat, fix, docs…) e fragmento em .changes/: npm run change (README, "Versionamento")
npm test            # Jest: unidade + integração
npm run test:e2e    # Playwright; sobe o servidor de desenvolvimento na porta 8081 sozinho
```

A CI (`.github/workflows/ci.yml` e `versao.yml`) roda as mesmas checagens em todo pull request e em todo push na `main`, com o Playwright no Chrome e no Safari/WebKit em paralelo, pulado em PR só de docs (README, "Integração contínua"). Preencha o modelo de PR (`.github/pull_request_template.md`).

## Trabalho em paralelo (Claude, Codex e pessoas)

Mais de um agente abre PRs ao mesmo tempo. Para um não atrapalhar o outro:

- **Um branch e um PR por tarefa**, criado a partir da `main` atualizada (`git fetch origin main`). O prefixo do branch diz quem cuida dele: `claude/…` para o Claude, `codex/…` para o Codex; pessoas usam outro nome.
- **Não mexa em branch ou PR de outro agente** (push, merge, rebase, fechar, resolver conversa) sem pedido do Yuiti. Só a Action Release mexe sozinha num PR: o PR de release (branch `release/proxima`). Se precisar do trabalho de outro PR, espere o merge e parta da `main`.
- **Antes de começar, veja os PRs abertos.** Se outro PR já mexe nos mesmos arquivos ou na mesma funcionalidade, diga isso ao Yuiti em vez de trabalhar por cima. Antes de implementar uma issue aberta, consulte também os PRs já integrados que a referenciam. Se houver entrega anterior, confirme o escopo restante e use o vínculo descrito no modelo de PR.
- **Nada de push na `main`.** A regra do repositório exige PR e commits assinados; também não force push em branch que já tem PR.
- **Versão e `CHANGELOG.md` só no PR de release.** Cada PR traz o seu fragmento em `.changes/` (arquivo novo, com o nome do branch), então PRs em paralelo não entram em conflito por causa da versão. O Yuiti decide quando fazer o merge do PR de release.
- **Migração do banco:** o número sai do `drizzle/meta/_journal.json`. Se a `main` ganhou uma migração depois que você gerou a sua, apague a sua (o `.sql`, o snapshot, a entrada no `_journal.json` e o import em `drizzle/migrations.js`), faça merge da `main` e rode `npm run db:generate` de novo. Nunca deixe duas migrações com o mesmo número.
- **ID de requisito novo:** se outro PR entrou na `main` com o mesmo número, troque o ID do seu PR (ele ainda não existe na `main`) para o maior + 1. `npm run check:docs` acusa o ID repetido.
- **Decisões ficam nos docs**, em "Regras confirmadas", e não na memória ou nas notas de um agente: o outro agente não as vê.
- **Assinatura de commits:** todo commit do `game-server` precisa de assinatura verificada, inclusive nas branches de PR. Ao publicar via GitHub, use um fluxo que assine o commit, como `createCommitOnBranch` pela API GraphQL. Confira o selo `Verified` de todos os commits na aba Commits antes de considerar a PR pronta.

## Review guidelines

Ao revisar um PR (inclusive com `@codex review`), confira:

- As regras de "Documentação" acima: requisito, status no registro de IDs, mapa de navegação, README e fragmento em `.changes/` no mesmo PR.
- Regra de jogo em `src/domain/` sem React Native e com teste; tela nova com teste de ponta a ponta; migração nova gerada pelo `db:generate`, sem editar migração que já está na `main`.
- Textos de interface em PT-BR e seguindo o [guia de interface](docs/interface.md).

## Expo muda a cada versão: não confie na memória

O Expo traz mudanças incompatíveis a cada SDK. Antes de escrever código que use uma API do Expo, do EAS ou do React Native:

1. Veja a versão principal do pacote `expo` no `package.json`.
2. Leia a documentação dessa versão: `https://docs.expo.dev/versions/v<versão>.0.0/`.
3. Para o resto, use https://docs.expo.dev/llms.txt, um índice da documentação com correções de enganos comuns de LLMs. Siga os links até a página certa; não responda de memória.

## Comandos do Expo

```bash
npx expo install <pacote>   # SEMPRE use no lugar de npm/yarn/pnpm add: escolhe a versão compatível com o SDK
npx expo start              # servidor de desenvolvimento
npx expo-doctor             # diagnostica problemas de dependências e configuração
npx expo install --fix      # corrige versões incompatíveis
```

## Navegação

- Use **Expo Router**. As rotas ficam em `src/app/`: cada arquivo é uma tela, e os arquivos `_layout.tsx` definem os navegadores.
- Importe `Link`, `router` e `useLocalSearchParams` de `expo-router`.
- Documentação: https://docs.expo.dev/router/introduction.md

## Build com EAS

O EAS gera, assina e publica o app na nuvem (`eas build`, `eas submit`) e envia atualizações OTA (`eas update`), sem Xcode nem Android Studio. Rode como `npx eas-cli@latest <comando>`. Documentação: https://docs.expo.dev/eas/index.md

## Regras do Expo

- As pastas `ios/` e `android/` são geradas (Continuous Native Generation). Nunca crie nem edite essas pastas à mão: configure o comportamento nativo no `app.json` e em config plugins.
- O Expo Go só traz os módulos nativos dele. Depois de adicionar uma biblioteca com código nativo, o app precisa de um development build (`npx expo run:android` ou `eas build --profile development`).
- Prefira os módulos recomendados do Expo a bibliotecas de terceiros. Documentação: https://docs.expo.dev/versions/latest/index.md
