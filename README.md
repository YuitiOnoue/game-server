# Auxiliar de Jogos

> Nome provisório. A identidade do app ainda está em aberto (ver [requisitos gerais §9](docs/requisitos/geral.md#9-itens-em-aberto--decisões-futuras)).

App mobile para **Android e iOS** que ajuda a conduzir **jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo, é a "mesa de apoio": organiza a sessão, sorteia times, rola dados, controla turnos, placar e timer e oferece jogos prontos, como o Impostor e a Fodinha.

- **Modo local offline.** Na web, funciona sem internet depois do primeiro acesso.
- **Um celular para todos.** O aparelho é passado de mão em mão (modo *passa e repassa*).
- **Genérico.** Utilitários configuráveis que servem para qualquer jogo.

---

## Instalar no celular

A [versão web do Auxiliar de Jogos](https://auxiliar-jogos.yuiti-onoue.workers.dev) é o canal principal de distribuição.

- **Android:** abra no Chrome e toque em **Instalar app**.
- **iPhone:** abra no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

Abra uma vez com internet antes de usar em modo avião. Quando aparecer **Nova versão disponível**, toque em **Atualizar**. Para guardar seus dados fora do navegador, abra **Cópia de segurança** na engrenagem de **Ajustes**. Os dados de uma instalação anterior do APK ficam no app Android. Mantenha essa instalação enquanto precisar dos dados que estão nela.

## Status

O status de cada fase está no [roadmap](docs/requisitos/geral.md#7-roadmap-em-fases), e o de cada requisito, no [registro de IDs](docs/requisitos/README.md#registro-de-ids).

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 58) |
| Linguagem | TypeScript (modo `strict`) |
| Navegação | [Expo Router](https://docs.expo.dev/router/introduction/) (rotas baseadas em arquivos) |
| Persistência | `expo-sqlite` + [Drizzle ORM](https://orm.drizzle.team/) (migrações com `drizzle-kit`) |
| Estado global *(a adicionar, se necessário)* | Zustand |
| Testes | Jest (`jest-expo`) para unidade e integração · [Playwright](https://playwright.dev/) para ponta a ponta |
| Build / distribuição | Export web do Expo na Cloudflare · EAS Build sob demanda |

## Como rodar

### Pré-requisitos

- [Node.js](https://nodejs.org/) LTS
- App **Expo Go** no celular ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) · [iOS](https://apps.apple.com/app/expo-go/id982107779))

### Instalação

```bash
git clone https://github.com/YuitiOnoue/game-server.git
cd game-server
npm install
```

### Testar no celular (Expo Go)

```bash
npx expo start
```

1. Um **QR code** aparece no terminal.
2. **Android:** abra o Expo Go e toque em *Scan QR code*. **iPhone:** aponte a câmera e toque no link.
3. O app abre no celular e recarrega sozinho a cada arquivo salvo. Sacuda o aparelho para abrir o menu de desenvolvedor.

> **Celular e computador precisam estar na mesma rede Wi-Fi.** A rede só é usada para enviar o código durante o desenvolvimento. O app em si é offline. Se não conectar (firewall, rede corporativa), use `npx expo start --tunnel`.

### Testar o modo offline

Siga as instruções de [instalação no celular](#instalar-no-celular), ligue o modo avião e reabra o app pela tela inicial. Crie uma sessão, feche o app e abra de novo para conferir os dados. Para testar especificamente o app nativo no Android, veja [APK sob demanda](#apk-sob-demanda).

### Windows com WSL

O projeto roda no WSL2 (Ubuntu, por exemplo) da mesma forma que no Linux. Instalação, testes, lint e a prévia web (`npm run web`, aberta no navegador do Windows em `localhost:8081`) funcionam sem ajustes. Alguns cuidados:

- **Deixe o projeto dentro do Linux** (ex.: `~/projetos/game-server`), **não** em `/mnt/c/...`. No disco do Windows o `npm install` fica muito mais lento e o recarregamento automático pode falhar.
- **Edite pelo VS Code com a extensão [WSL](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-wsl)**, abrindo a pasta com `code .` de dentro do WSL.

**Conectar o Expo Go do celular.** No modo de rede padrão (NAT), o WSL2 fica numa rede virtual interna: o QR code aponta para um IP `172.x.x.x` que o celular não alcança. Escolha uma das opções:

| Opção | Como fazer | Observação |
|---|---|---|
| **1. Túnel** (mais simples) | `npx expo start --tunnel` | Exige internet e recarrega um pouco mais devagar. |
| **2. Rede espelhada** (Windows 11 22H2+) | Veja os passos abaixo | Rápido, pela rede local. Configuração feita uma única vez. |
| **3. Metro no Windows** | Instale o Node no Windows e rode `npx expo start` pelo PowerShell | Funciona de cara, mas você mantém dois ambientes. |

Passos da rede espelhada:

1. Crie (ou edite) `C:\Users\<seu-usuário>\.wslconfig` com:
   ```ini
   [wsl2]
   networkingMode=mirrored
   ```
2. No PowerShell, reinicie o WSL: `wsl --shutdown`.
3. Libere a porta do Metro no firewall (PowerShell como administrador):
   ```powershell
   New-NetFirewallRule -DisplayName "Expo Metro 8081" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow
   ```
4. Se o QR code ainda mostrar um IP errado, informe o IP do Windows na rede Wi-Fi (veja com `ipconfig`):
   ```bash
   REACT_NATIVE_PACKAGER_HOSTNAME=192.168.0.10 npx expo start
   ```

> **Emulador Android:** conectar o emulador do Windows ao WSL exige configurar o `adb` entre os dois sistemas. É bem mais simples usar o Expo Go num celular de verdade. **Simulador iOS:** só existe no macOS.

## Testes

| Tipo | Onde fica | Comando |
|---|---|---|
| **Unitários:** regras de negócio em TypeScript puro | `src/domain/*.test.ts` | `npm test` |
| **Integração:** consultas e gravações no banco, contra um SQLite real em memória com as mesmas migrações do app | `src/db/__tests__/` | `npm test` |
| **Ponta a ponta:** fluxos de tela na versão web compilada, com o banco do navegador | `e2e/` | `npm run test:e2e` |

- O Playwright gera a versão web (`npm run web:export`) e inicia dois serviços locais. O Wrangler, em 8787, serve o app e a sala do modo online. O servidor da porta 8082 atende só os testes de instalação e uso sem internet. Deixe as duas portas livres: a 8082 precisa estar, e na 8787, fora da CI, o Playwright reaproveita o que já estiver respondendo. Como é a versão compilada, os avisos de desenvolvimento do React (por exemplo, `key` repetida numa lista) não aparecem nos testes: confira o console na prévia (`npm run web`) ao criar uma tela. Cada teste de tela começa com o banco vazio e rodam até dois por vez.
- Um teste de ponta a ponta **falha se aparecer qualquer erro no console** do navegador (`e2e/fixtures.ts`). Importe `test` e `expect` de `./fixtures`, não de `@playwright/test`; só testes que não abrem página, como o `e2e/sala.spec.ts`, importam direto do Playwright.
- Os testes rodam no Chrome (Pixel 7) e no Safari/WebKit (iPhone 15). Para executar um por vez, use `npm run test:e2e -- --project=chromium` ou `npm run test:e2e -- --project=webkit`. Na CI, os dois rodam em paralelo.
- Na primeira vez, instale os navegadores do Playwright: `npx playwright install chromium webkit`. No Linux/WSL, se faltarem bibliotecas do sistema: `npx playwright install --with-deps chromium webkit`.
- Para investigar uma falha com o histórico passo a passo: `npx playwright test --trace on` e depois `npx playwright show-report`.

### Checagens antes do PR

Rode `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run check:docs` e `npm test`. Para mudanças que afetam a execução, rode `npm run test:e2e`. Registre os projetos do Playwright executados e as dispensas no PR. Mudanças apenas em Markdown, com exceção de `CHANGELOG.md`, dispensam o E2E na CI.

Rode `npm run check:changes` após criar os commits do PR. O comando compara a base com `HEAD`. Use `PR_TITLE='fix(timer): sincronizar duração' npm run check:changes` para testar o título exato. Sem `PR_TITLE`, vale o assunto do último commit.

## Integração contínua

O Dependabot verifica npm e GitHub Actions toda semana. Para npm, atualiza só o `package-lock.json` dentro das versões permitidas pelo `package.json`. Esses PRs usam `chore` e ficam fora de Novidades, mas podem mudar o código publicado na web. Antes do merge, revise as dependências de produção alteradas, confira a compatibilidade com o SDK do Expo e o React Native (`npx expo install --check`) e teste os fluxos afetados. Eles chegam à produção no próximo release.

As Actions externas ficam fixadas pelo SHA, com a versão em comentário. Ao atualizar, confira a correspondência com a tag oficial. Ferramentas executadas com `npx` em passos `run`, como o EAS CLI do APK, exigem revisão manual.

O GitHub Actions roda lint, formatação, typecheck, checagem dos docs e Jest num job, e o Playwright no Chrome e no Safari/WebKit em dois jobs paralelos, em todo pull request. No push comum na `main`, as checagens rápidas liberam a publicação de dev: o Playwright já rodou no PR e volta a rodar no PR de release e no merge dele, antes de publicar. Dois PRs que só quebram juntos aparecem no PR de release. Cada PR e o branch de release cancelam sua execução anterior quando chega um novo commit. Na `main`, os pushes ficam em fila na **CI da main** (`.github/workflows/ci-main.yml`), que chama a mesma CI (`.github/workflows/ci.yml`) sem substituir execuções pendentes. PR que só muda arquivos `.md` (fora o `CHANGELOG.md`) pula o Playwright. A instalação das bibliotecas do navegador tem limite de 3 minutos e, se não terminar, tenta de novo por outro servidor do Ubuntu (`scripts/playwright-deps.sh`). Se o Playwright falhar, o relatório fica disponível como artefato da execução por 7 dias. Quanto tempo a etapa do Playwright leva e por que o Chrome não é dividido em mais jobs: [tempo do Playwright](docs/tempo-playwright.md).

### Revisão do Claude

Todo PR pronto para revisão passa pelo Claude (`.github/workflows/revisao.yml`), que segue as "Review guidelines" do [AGENTS.md](AGENTS.md#review-guidelines) e só comenta: não corrige nem faz push. A checagem **Revisão do Claude** fica verde ("pode mergear") ou vermelha, quando há problema que bloqueia ou a revisão não terminou. Sugestões não travam o merge.

**Por enquanto, a checagem só avisa:** vermelha, ela não impede o merge. Para voltar a travar, marque "Revisão do Claude" em "Require status checks to pass" na regra da `main`.

Um problema só bloqueia depois de duas conferências: o trecho citado precisa existir no arquivo, e uma segunda análise, que só roda nesse caso, precisa confirmar o erro. O que cai aparece contado no comentário.

- **Uma revisão por PR**, quando ele fica pronto, para poupar o limite da assinatura. Commit novo não gera outra: vale o último veredito, verde ou vermelho.
- **Passam sem revisão:** rascunhos (até ficarem prontos), o PR de release e os PRs só de `.md` (fora o `CHANGELOG.md`).
- **Rótulo `revisar`:** pede outra revisão, por exemplo depois de ajustar um problema que bloqueia ou de mudar muito o PR. É o caminho nos PRs do Dependabot, que não recebem os segredos das Actions.
- **Rótulo `revisao-dispensada`:** libera o merge sem a revisão enquanto estiver no PR. Serve para um achado de que o Yuiti discorda ou para quando o limite da assinatura acabar. Só o Yuiti usa.

A revisão gasta o limite da assinatura do Claude. Ela precisa do segredo `CLAUDE_CODE_OAUTH_TOKEN` (gere com `claude setup-token`). O modelo fica em `--model`, no workflow.

### Publicação

**Web de desenvolvimento (RF-15.10).** A cada push na `main`, o job `deploy-dev` publica em [DEV](https://auxiliar-jogos-dev.yuiti-onoue.workers.dev) após as checagens. No release também aguarda o Playwright. A faixa amarela e o nome do atalho identificam o ambiente. O endereço é público. Para testar com outras pessoas, compartilhe o convite gerado ali. As salas, os dados do navegador, os erros, o feedback e os contadores de limite ficam separados dos de produção. As cotas da conta Cloudflare são compartilhadas.

O deploy de DEV consulta o commit ativo na Cloudflare e pula reexecuções de commits anteriores. Se o índice ou algum dos mapas a preservar continuar indisponível depois das tentativas, o job falha e o Worker ativo continua servindo os arquivos anteriores. Nesse caso, use **Re-run failed jobs** na **CI da main**.

Para gerar a página de dev localmente, rode `npm run web:export -- --dev` e confira com `npx wrangler deploy --env dev --dry-run`. Para acessar as listas de erros e feedback, defina uma senha exclusiva com `npx wrangler secret put CHAVE_ERROS --env dev` após o primeiro deploy. Sem ela, as listas ficam fechadas.

**Web de produção:** só o merge do PR de release publica (a versão do `app.json` muda). O job `deploy-web` aguarda as checagens e o Playwright antes de publicar. Os outros merges na `main` rodam só as checagens rápidas e chegam à produção no próximo release. Se a publicação falhar, use **Re-run failed jobs** na execução **CI da main** daquele merge. O job gera a web estática com `npm run web:export` (pasta `dist/`, como aplicativo de página única: ver `app.config.js`; o script também liga o manifesto e gera o service worker `dist/sw.js` a partir de `scripts/web/sw.js`, para instalar na tela inicial e abrir sem internet; a fonte de ícones vai só com os que aparecem em `src/`) e publica na Cloudflare (`wrangler.jsonc`), em `auxiliar-jogos.<subdomínio>.workers.dev` (RF-15). O mesmo Worker tem a sala do modo online (RF-14): os arquivos são servidos direto, e só as rotas `/api/*` passam pelo script `worker/index.ts`, com um Durable Object por sala (`worker/sala.ts`) e um para o [registro de erros](#erros-do-app) e o feedback (`worker/erros.ts`). O job precisa dos segredos `CLOUDFLARE_API_TOKEN` ([permissões do token](docs/token-cloudflare.md)) e `CLOUDFLARE_ACCOUNT_ID`. Os cabeçalhos que o banco precisa no navegador ficam em `public/_headers`. Para conferir a página publicada antes do merge: `npm run web:export` e `npm run web:serve` (abre em `localhost:8082` com os mesmos cabeçalhos) ou `npm run sala` (página e sala juntas em `localhost:8787`).

### Erros do app

Os erros que o app envia (RNF-13) ficam em `https://auxiliar-jogos.yuiti-onoue.workers.dev/api/erros`, e o feedback de quem usa (RF-20), em `/api/feedback`, com a mesma senha. O navegador pede uma senha; o nome de usuário pode ser qualquer um.

A senha é o segredo `CHAVE_ERROS` do Worker, com pelo menos 16 caracteres. Para criar ou trocar, depois da primeira publicação com o registro de erros: painel da Cloudflare → **Workers & Pages** → `auxiliar-jogos` → **Settings** → **Variables and Secrets** → **Add**, tipo **Secret**. Ou, no terminal, `npx wrangler secret put CHAVE_ERROS`. Sem o segredo, o Worker recebe os erros e o feedback, mas as listas não abrem. Para testar no computador: `npm run sala -- --var CHAVE_ERROS:<senha>`.

Ao abrir um erro da web, a lista troca a posição no código publicado pelo arquivo e a linha originais. Os mapas ficam em `/mapas/`: o `npm run web:export` grava o mapa atual, e cada job de publicação traz os mapas anteriores do próprio ambiente.

No servidor de desenvolvimento do Expo, o app mostra o código e não envia nada.

## Scripts

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento |
| `npm run android` | Abre no emulador Android |
| `npm run ios` | Abre no simulador iOS (requer macOS) |
| `npm run web` | Prévia no navegador (apenas para desenvolvimento) |
| `npm run web:export` | Gera a versão web publicada em `dist/`, com manifesto e service worker |
| `npm run web:serve` | Serve o `dist/` em `localhost:8082` com os cabeçalhos da Cloudflare |
| `npm run sala` | Sala do modo online no runtime local da Cloudflare, em `localhost:8787` (também serve o `dist/`) |
| `npm run lint` | Lint com ESLint (`eslint-config-expo`) |
| `npm run format` | Formata o código com Prettier (`.prettierrc.json`) |
| `npm run format:check` | Confere se o código está formatado (roda na CI) |
| `npm run typecheck` | Checagem de tipos com TypeScript |
| `npm test` | Testes unitários e de integração (Jest) |
| `npm run test:e2e` | Testes de ponta a ponta (Playwright) |
| `npm run check:docs` | Confere links e IDs de requisitos nos docs |
| `npm run check:changes` | Confere o tipo do PR (`feat`, `fix`…) e o fragmento de novidades em `.changes/` |
| `npm run change` | Grava o fragmento de novidades do PR em `.changes/` |
| `npm run db:generate` | Gera uma nova migração a partir de `src/db/schema.ts` |

## Versionamento

O app segue o [SemVer](https://semver.org/lang/pt-BR/) na série **0.x** até a primeira publicação na loja, que será a **1.0.0**. A versão fica em `app.json` (`expo.version`), com o `package.json` acompanhando o mesmo número.

- **Build (versionCode):** fica guardado no EAS (`appVersionSource: remote`) e sobe sozinho a cada build dos perfis `preview` e `production`. Não há número de build no repositório.
- **Na tela inicial:** o rodapé mostra versão e build, ex.: "v0.6.0 (build 12)" (RNF-09). Tocar nele abre a tela Novidades (RNF-10).

**O tipo do PR define o incremento da próxima versão.** O título do PR começa com um tipo do [Conventional Commits](https://www.conventionalcommits.org/pt-br/). A versão e o `CHANGELOG.md` só mudam no **PR de release**, montado por uma Action; assim, PRs em paralelo não entram em conflito por causa da versão.

| Tipo no título | Quando usar | No próximo PR de release |
|---|---|---|
| `feat:` | Funcionalidade nova | Sobe o minor: 0.8.0 → 0.9.0 |
| `fix:`, `perf:`, `refactor:` | Correção, desempenho, refatoração, atualização de biblioteca | Sobe o patch: 0.8.0 → 0.8.1 |
| `docs:`, `chore:`, `test:`, `ci:` | Docs, testes, scripts, CI: nada muda no app instalado | Nada |

- Escopo opcional entre parênteses: `fix(dedos): círculo fora do lugar`. O número não acompanha o número da fase do roadmap.
- **Fragmento de novidades:** todo PR `feat`, `fix`, `perf` ou `refactor` traz um arquivo novo em `.changes/` com o tipo e uma linha curta (até 80 caracteres), em português, para quem usa o app: o que a pessoa vê de diferente, sem IDs nem nomes do código. Ex.: "Roleta com pesos." `npm run change -- feat "Roleta com pesos."` grava `.changes/<branch>.md`; rodar de novo acrescenta outra linha no mesmo arquivo.
- A Action `.github/workflows/versao.yml` roda `npm run check:changes` em todo PR, inclusive quando o título muda. Ela falha se o título não tiver tipo, se um PR que muda o app não trouxer fragmento com o mesmo incremento do título (ou trouxer linha com mais de 80 caracteres), se um PR mexer na versão ou no `CHANGELOG.md` ou se um PR `docs`/`chore`/`test`/`ci` mexer no app (`src/` fora dos testes, `assets/`, `drizzle/`, `app.json`, `eas.json`, `CHANGELOG.md`, configs do Babel e do Metro ou as dependências do `package.json`). PRs comuns com esses quatro tipos também precisam ter zero fragmentos. O disparo manual do workflow Versão vale somente no branch `release/proxima`. A Action aplica o rótulo do tipo aos PRs do próprio repositório, com exceção dos PRs do Dependabot.
- **PR de release:** a cada push na `main`, a Action `.github/workflows/release.yml` (`scripts/release-pr.mjs`) junta os fragmentos que estão na `main`, sobe a versão pelo maior tipo (algum `feat` sobe o minor; senão, o patch), põe a seção da versão no topo do `CHANGELOG.md` e apaga os fragmentos. Tudo vai num commit feito pela API (assinado pelo GitHub) no branch `release/proxima`, refeito sempre a partir da `main`, e no PR "chore(release): versão X.Y.Z", aberto para o Yuiti. Ninguém edita esse PR à mão: para mudar uma linha, edite o fragmento num PR normal. Ao abrir ou atualizar o PR, a Action Release dispara **CI** e **Versão** por `workflow_dispatch` em `release/proxima`. Aguarde o sucesso dessas duas execuções no último commit antes de fazer o merge. As execuções do evento `pull_request` podem continuar aguardando aprovação. Depois do merge, a CI completa, com o Playwright, roda na `main` e, em seguida, publica a versão web. Para a Action abrir o PR, fica ligada a opção "Allow GitHub Actions to create and approve pull requests" (Settings → Actions → General).

**Publicar uma versão é fazer o merge (squash) do PR de release**, quando quiser: várias funcionalidades podem sair juntas. Até lá, a `main` continua com o número da última versão, e a web de produção, com o conteúdo dela. No merge, a Action `.github/workflows/release.yml` cria sozinha a tag `vX.Y.Z` e o Release com as notas geradas a partir dos PRs, separadas em Funcionalidades, Correções e Outros pelo rótulo do tipo (`.github/release.yml`). As notas do Release são técnicas, para quem desenvolve; para quem usa o app, o registro é o `CHANGELOG.md`.

### APK sob demanda

Abra **Actions → APK → Run workflow** e selecione `main`.

- Para testar o código atual, deixe **Tag do Release** em branco. O `auxiliar-de-jogos-X.Y.Z.apk` fica nos artefatos da execução.
- Para anexar um APK ao Release, informe a tag da versão, por exemplo `v0.26.0`. A Action usa o código da tag e confere a versão do `app.json` antes do build. Só anexa o APK se a tag continuar apontando para o commit usado no build. Se já houver um APK com o mesmo nome no Release, ele é preservado.

A Action usa o perfil `preview` do `eas.json` e o segredo `EXPO_TOKEN` do repositório. O build roda no GitHub com `eas build --local` e usa a chave de assinatura e o `versionCode` guardados no EAS.

O APK traz só o código para processadores ARM, os dos celulares (`expo-build-properties` no `app.json`), e fica com cerca de metade do tamanho. Ele não instala em emulador x86.

Para testar na nuvem da Expo, use `npx eas-cli@latest build --profile preview --platform android`. Esse build usa a cota do EAS. Se houver uma publicação na Play Store, use o perfil `production` para gerar um Android App Bundle (`.aab`).

## Estrutura do projeto

```
.
├── .github/                 # CI e modelo de pull request
├── docs/interface.md        # guia de interface: templates de tela e regras de botões
├── docs/requisitos/         # requisitos: índice, geral.md, funcionalidades/ e jogos/
├── drizzle/                 # migrações SQL geradas (não editar à mão)
├── e2e/                     # testes de ponta a ponta (Playwright)
├── patches/                 # ajustes em dependências, aplicados pelo patch-package no npm install
├── public/                  # arquivos copiados como estão na versão web (_headers, manifesto, ícones)
├── scripts/                 # scripts do projeto (ex.: checagem dos docs, export da web)
├── assets/                  # ícones, letra do app (gerada por scripts/fonte.py), splash screen e sons (alerta do timer)
├── .changes/                # fragmentos de novidades dos PRs, juntados pelo PR de release
├── CHANGELOG.md             # novidades de cada versão, mostradas no app (RNF-10)
├── worker/                  # Worker da Cloudflare: sala do modo online (RF-14), registro de erros (RNF-13) e feedback (RF-20)
├── wrangler.jsonc           # publicação da versão web e do Worker na Cloudflare (RF-15, RF-14, RNF-13)
└── src/
    ├── app/                 # telas: cada arquivo é uma rota (Expo Router)
    ├── components/          # componentes de UI reutilizáveis
    ├── constants/           # tema (cores, espaçamentos, fontes)
    ├── db/                  # schema, conexão, repositórios e hooks de consulta (Drizzle)
    ├── domain/              # regras de negócio em TypeScript puro + testes
    ├── hooks/               # hooks de UI
    ├── types/               # declarações de tipos
    └── utils/               # utilitários fora da UI (ex.: conexão com a sala online, arquivos na web)
```

As telas e o caminho entre elas estão no [mapa de navegação](docs/requisitos/geral.md#8-mapa-de-navegação).

## Convenções

As convenções de código, testes e documentação ficam no [`AGENTS.md`](AGENTS.md), que vale para pessoas e agentes de IA. Em resumo: lógica de jogo em TypeScript puro com testes, dependências via `npx expo install`, interface em português e as checagens rodando antes de abrir PR.

## Documentação

- [`docs/requisitos/`](docs/requisitos/README.md): requisitos numerados (RF/RNF), roadmap e registro de IDs com a fase e o status de cada um.
- [`docs/interface.md`](docs/interface.md): guia de interface, com os templates de tela e as regras de botões, ícones, diálogos e textos.
- [`AGENTS.md`](AGENTS.md): convenções do projeto e regras para manter os docs atualizados.

## Licença

Este projeto **não possui licença de código aberto**. Todos os direitos reservados: o código pode ser visualizado, mas não pode ser copiado, modificado ou redistribuído sem autorização.
