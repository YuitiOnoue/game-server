# Auxiliar de Jogos

> Nome provisório. A identidade do app ainda está em aberto (ver [requisitos gerais §8](docs/requisitos/geral.md#8-itens-em-aberto--decisões-futuras)).

App mobile para **Android e iOS** que ajuda a conduzir **jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo, é a "mesa de apoio": organiza a sessão, sorteia times, rola dados e, nas próximas fases, controla turnos, placar, timer e mais.

- **100% offline.** Não precisa de internet, servidor nem conta.
- **Um celular para todos.** O aparelho é passado de mão em mão (modo *passa e repassa*).
- **Genérico.** Utilitários configuráveis que servem para qualquer jogo.

---

## Status

✅ **Fase 1 implementada.** Funcionam: criação de sessão com cadastro de jogadores (salva no aparelho), lista de sessões abertas com troca da sessão ativa, o menu principal da sessão, o gerenciamento de jogadores, o encerramento de sessões (arquivamento, consulta e exclusão), o sorteio de times (aleatório com restrições ou manual, com o último sorteio no menu) e a tela de dados e moeda (dados padrão e personalizados, resultado com soma e histórico da sessão). A Fase 1 está em validação no celular, e a Fase 2 está em desenvolvimento num branch separado.

| Fase | Entrega | Status |
|---|---|---|
| **1. Lobby + Times + Dados** | Sessões, jogadores, sorteio de times com restrições, dados e moeda | ✅ Implementada (em validação) |
| **2. Partida básica** | Turnos, placar, condição de vitória, desfazer, resumo da sessão, tela ligada | 🚧 Em desenvolvimento |
| **3. Times ranqueados + Presets** | Ranking por jogo, presets salvos, compartilhamento por QR code | ⏳ Planejada |
| **4. Utilitários** | Timer, roleta, sorteio de quem começa | ⏳ Planejada |
| **5. Jogos com segredo** | Funções secretas, banco de palavras, histórico de partidas | ⏳ Planejada |

A especificação completa, com todos os requisitos numerados (RF/RNF), está em [`docs/requisitos/`](docs/requisitos/README.md), com um doc geral e um doc por funcionalidade.

## Funcionalidades da Fase 1

- **Sessões:** nome opcional (padrão: data e hora), várias sessões abertas com troca da ativa, retomada automática e arquivamento ao encerrar (sessões arquivadas podem ser consultadas e excluídas).
- **Jogadores:** de 1 a algumas dezenas, sem nomes repetidos, e podem ser adicionados, editados, removidos e reordenados a qualquer momento.
- **Sorteio de times:** modo aleatório ou manual, 2 ou mais times, aviso de divisão desigual e restrições salvas na sessão (fixar jogador, sempre juntos, sempre separados).
- **Dados e moeda:** moeda, d4, d6, d10, d20, d100 e dados personalizados com faces de texto. Combinação de tipos na mesma jogada, resultado com valores individuais e soma, botão de rolar novamente e histórico da sessão.

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 58) |
| Linguagem | TypeScript (modo `strict`) |
| Navegação | [Expo Router](https://docs.expo.dev/router/introduction/) (rotas baseadas em arquivos) |
| Persistência | `expo-sqlite` + [Drizzle ORM](https://orm.drizzle.team/) (migrações com `drizzle-kit`) |
| Estado global *(a adicionar, se necessário)* | Zustand |
| Testes | Jest (`jest-expo`) para unidade e integração · [Playwright](https://playwright.dev/) para ponta a ponta |
| Build / distribuição | EAS Build |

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

### Testar o modo offline de verdade

O Expo Go depende do computador para carregar o código. Para testar o app como o usuário final vai usar, gere um build instalável. O repositório já traz o `eas.json` com o perfil `preview` (gera um `.apk` para instalar direto no Android) e o identificador do app (`com.yuitionoue.auxiliardejogos`). É preciso ter uma conta Expo (gratuita), e o build roda na nuvem da Expo:

```bash
npx eas-cli@latest login   # só na primeira vez
npx eas-cli@latest init    # só na primeira vez: cria o projeto no expo.dev e grava o projectId no app.json (faça commit)
npx eas-cli@latest build --profile preview --platform android
```

- No primeiro build, aceite quando o EAS oferecer gerar a chave de assinatura (keystore). Ela fica guardada na conta Expo.
- No fim, o terminal mostra um link e um QR code para baixar o `.apk`. O Android pede permissão para instalar apps de fontes desconhecidas.
- Instale o `.apk` e use o app em modo avião.
- **iPhone:** instalar um build num aparelho real exige conta Apple Developer paga. Sem ela, use o Expo Go.

> Se o Expo Go da loja não abrir o projeto por diferença de versão do SDK, use o `.apk` acima no Android.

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
| **Ponta a ponta:** fluxos de tela na prévia web, com o banco do navegador | `e2e/` | `npm run test:e2e` |

- Os testes de ponta a ponta sobem o servidor de desenvolvimento sozinhos (ou reaproveitam um já aberto na porta 8081). Cada teste começa com o banco vazio.
- Um teste de ponta a ponta **falha se aparecer qualquer erro no console** do navegador (`e2e/fixtures.ts`). Importe `test` e `expect` de `./fixtures`, não de `@playwright/test`.
- Na primeira vez, instale o navegador do Playwright: `npx playwright install chromium`. No Linux/WSL, se faltarem bibliotecas do sistema: `npx playwright install --with-deps chromium`.
- Para investigar uma falha com o histórico passo a passo: `npx playwright test --trace on` e depois `npx playwright show-report`.

## Integração contínua

O GitHub Actions roda dois jobs em todo pull request e em todo push na `main`:

| Job | O que faz |
|---|---|
| **Lint, typecheck e Jest** | `npm run lint`, `npm run typecheck` e `npm test` |
| **Playwright (prévia web)** | Instala o Chromium e roda `npm run test:e2e`. Se falhar, o relatório fica disponível como artefato da execução por 7 dias. |

## Scripts

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento |
| `npm run android` | Abre no emulador Android |
| `npm run ios` | Abre no simulador iOS (requer macOS) |
| `npm run web` | Prévia no navegador (apenas para desenvolvimento) |
| `npm run lint` | Lint com ESLint (`eslint-config-expo`) |
| `npm run typecheck` | Checagem de tipos com TypeScript |
| `npm test` | Testes unitários e de integração (Jest) |
| `npm run test:e2e` | Testes de ponta a ponta (Playwright) |
| `npm run db:generate` | Gera uma nova migração a partir de `src/db/schema.ts` |

## Estrutura do projeto

```
.
├── .github/workflows/ci.yml # CI: lint, typecheck, Jest e Playwright
├── app.json                 # configuração do Expo (nome, ícones, pacote Android)
├── eas.json                 # perfis de build do EAS (preview = APK Android)
├── docs/
│   └── requisitos/          # requisitos: geral.md, funcionalidades/ e jogos/
├── drizzle/                 # migrações SQL geradas (não editar à mão)
├── e2e/                     # testes de ponta a ponta (Playwright)
│   └── fixtures.ts          # test/expect que falham em erro de console
├── assets/                  # ícones e splash screen
└── src/
    ├── app/                 # telas — cada arquivo é uma rota (Expo Router)
    │   ├── _layout.tsx      # navegador raiz (Stack) + banco de dados
    │   ├── index.tsx        # tela inicial
    │   ├── sessao/nova.tsx  # nova sessão + jogadores
    │   ├── sessao/[id]/index.tsx      # menu principal da sessão
    │   ├── sessao/[id]/jogadores.tsx  # gerenciar jogadores da sessão
    │   ├── sessao/[id]/sortear.tsx    # configurar e realizar o sorteio de times
    │   ├── sessao/[id]/times.tsx      # resultado do sorteio
    │   ├── sessao/[id]/dados.tsx      # dados e moeda (seleção com + / −)
    │   ├── sessao/[id]/jogada.tsx     # resultado da jogada (valores e soma)
    │   ├── sessao/[id]/historico.tsx  # histórico de jogadas da sessão
    │   ├── sessao/[id]/dado.tsx       # criar, editar e excluir dado personalizado
    │   ├── sessao/[id]/partida-nova.tsx  # configurar nova partida (turnos, placar, vitória)
    │   ├── sessao/[id]/partida.tsx       # partida: vez, placar, desfazer e vitória
    │   ├── sessoes.tsx      # sessões abertas (troca da sessão ativa)
    │   ├── arquivadas/index.tsx       # sessões arquivadas
    │   └── arquivadas/[id].tsx        # consulta e exclusão de uma sessão arquivada
    ├── components/          # componentes de UI reutilizáveis
    ├── constants/           # tema (cores, espaçamentos, fontes)
    ├── db/                  # schema, conexão, repositórios e hooks de consulta (Drizzle)
    │   ├── __tests__/       # testes de integração do banco
    │   └── testing/         # banco em memória para testes
    ├── domain/              # regras de negócio em TypeScript puro + testes
    ├── hooks/               # hooks de UI
    └── types/               # declarações de tipos (ex.: importação de .sql)
```

## Convenções

- **Lógica de jogo em TypeScript puro.** Regras como sorteio de times e rolagem de dados ficam fora dos componentes e sem dependência de React Native. Isso facilita testes e permite reaproveitar a lógica num futuro modo rede.
- **Somente rotas em `src/app/`.** Componentes, hooks e utilitários ficam fora dessa pasta.
- **Dependências via `npx expo install <pacote>`**, que resolve versões compatíveis com o SDK.
- **Mudanças no banco:** altere `src/db/schema.ts` e rode `npm run db:generate`. Nunca edite migrações já publicadas.
- **Testes junto com o código:** regra de negócio nova ganha teste unitário; consulta nova no banco ganha teste de integração; fluxo de tela novo ganha teste de ponta a ponta.
- **Antes de abrir PR:** rode `npm run lint`, `npm run typecheck`, `npm test` e `npm run test:e2e`. O CI (`.github/workflows/ci.yml`) roda as mesmas checagens em todo PR e em todo push na `main`.
- **Idioma:** interface em português (PT-BR), com textos preparados para internacionalização futura.
- **Usabilidade em mesa:** botões grandes, alto contraste e leitura à distância.

## Documentação

- [`docs/requisitos/`](docs/requisitos/README.md): índice e registro de IDs; [`geral.md`](docs/requisitos/geral.md) com visão, RNF, roadmap e mapa de navegação; [`funcionalidades/`](docs/requisitos/funcionalidades/) com os RF de cada utilitário; [`jogos/`](docs/requisitos/jogos/) para jogos específicos.
- [`AGENTS.md`](AGENTS.md): orientações para agentes de IA que trabalham neste repositório.

## Licença

Este projeto **não possui licença de código aberto**. Todos os direitos reservados: o código pode ser visualizado, mas não pode ser copiado, modificado ou redistribuído sem autorização.
