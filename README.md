# Auxiliar de Jogos

> Nome provisório. A identidade do app ainda está em aberto (ver [requisitos §8](docs/requisitos.md#8-itens-em-aberto--decisões-futuras)).

App mobile para **Android e iOS** que ajuda a conduzir **jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo, é a "mesa de apoio": organiza a sessão, sorteia times, rola dados e, nas próximas fases, controla turnos, placar, timer e mais.

- **100% offline.** Não precisa de internet, servidor nem conta.
- **Um celular para todos.** O aparelho é passado de mão em mão (modo *passa e repassa*).
- **Genérico.** Utilitários configuráveis que servem para qualquer jogo.

---

## Status

🚧 **Fase 1 em desenvolvimento.** Já funcionam: tela inicial, criação de sessão com cadastro de jogadores (salva no aparelho), lista de sessões abertas com troca da sessão ativa e o menu principal da sessão. As demais opções ainda são *placeholders*.

| Fase | Entrega | Status |
|---|---|---|
| **1. Lobby + Times + Dados** | Sessões, jogadores, sorteio de times com restrições, dados e moeda | 🚧 Em andamento |
| **2. Partida básica** | Turnos, placar, condição de vitória, desfazer, resumo da sessão | ⏳ Planejada |
| **3. Times ranqueados + Presets** | Ranking por jogo, presets salvos, compartilhamento por QR code | ⏳ Planejada |
| **4. Utilitários** | Timer, roleta, sorteio de quem começa | ⏳ Planejada |
| **5. Jogos com segredo** | Funções secretas, banco de palavras, histórico de partidas | ⏳ Planejada |

A especificação completa, com todos os requisitos numerados (RF/RNF), está em [`docs/requisitos.md`](docs/requisitos.md).

## Funcionalidades da Fase 1

- **Sessões:** nome opcional (padrão: data e hora), várias sessões abertas com troca da ativa, retomada automática e arquivamento ao encerrar (sessões arquivadas podem ser consultadas e excluídas).
- **Jogadores:** de 1 a algumas dezenas, sem nomes repetidos, e podem ser adicionados, editados, removidos e reordenados a qualquer momento.
- **Sorteio de times:** modo aleatório ou manual, 2 ou mais times, aviso de divisão desigual e restrições salvas na sessão (fixar jogador, sempre juntos, sempre separados).
- **Dados e moeda:** d4, d6, d10, d20, d100, moeda e dados personalizados com faces de texto. Combinação de tipos na mesma jogada, resultado com valores individuais e soma, e histórico da sessão.

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 58) |
| Linguagem | TypeScript (modo `strict`) |
| Navegação | [Expo Router](https://docs.expo.dev/router/introduction/) (rotas baseadas em arquivos) |
| Persistência | `expo-sqlite` + [Drizzle ORM](https://orm.drizzle.team/) (migrações com `drizzle-kit`) |
| Estado global *(a adicionar, se necessário)* | Zustand |
| Testes | Jest (`jest-expo`) |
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

O Expo Go depende do computador para carregar o código. Para testar o app como o usuário final vai usar, gere um build instalável. É preciso ter uma conta Expo (gratuita), e o build roda na nuvem da Expo:

```bash
npx eas-cli@latest build:configure   # só na primeira vez: cria o eas.json
npx eas-cli@latest build --profile preview --platform android
```

Instale o `.apk` gerado e use o app em modo avião.

## Scripts

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento |
| `npm run android` | Abre no emulador Android |
| `npm run ios` | Abre no simulador iOS (requer macOS) |
| `npm run web` | Prévia no navegador (apenas para desenvolvimento) |
| `npm run lint` | Lint com ESLint (`eslint-config-expo`) |
| `npm run typecheck` | Checagem de tipos com TypeScript |
| `npm test` | Testes unitários (Jest) |
| `npm run db:generate` | Gera uma nova migração a partir de `src/db/schema.ts` |

## Estrutura do projeto

```
.
├── docs/
│   └── requisitos.md        # requisitos, roadmap e decisões
├── drizzle/                 # migrações SQL geradas (não editar à mão)
├── assets/                  # ícones e splash screen
└── src/
    ├── app/                 # telas — cada arquivo é uma rota (Expo Router)
    │   ├── _layout.tsx      # navegador raiz (Stack) + banco de dados
    │   ├── index.tsx        # tela inicial
    │   ├── sessao/nova.tsx  # nova sessão + jogadores
    │   ├── sessao/[id].tsx  # menu principal da sessão
    │   ├── sessoes.tsx      # sessões abertas (troca da sessão ativa)
    │   └── arquivadas.tsx   # (placeholder) sessões arquivadas
    ├── components/          # componentes de UI reutilizáveis
    ├── constants/           # tema (cores, espaçamentos, fontes)
    ├── db/                  # schema, conexão e consultas (Drizzle)
    ├── domain/              # regras de negócio em TypeScript puro + testes
    └── hooks/               # hooks de UI
```

## Convenções

- **Lógica de jogo em TypeScript puro.** Regras como sorteio de times e rolagem de dados ficam fora dos componentes e sem dependência de React Native. Isso facilita testes e permite reaproveitar a lógica num futuro modo rede.
- **Somente rotas em `src/app/`.** Componentes, hooks e utilitários ficam fora dessa pasta.
- **Dependências via `npx expo install <pacote>`**, que resolve versões compatíveis com o SDK.
- **Mudanças no banco:** altere `src/db/schema.ts` e rode `npm run db:generate`. Nunca edite migrações já publicadas.
- **Antes de abrir PR:** rode `npm run lint`, `npm run typecheck` e `npm test`.
- **Idioma:** interface em português (PT-BR), com textos preparados para internacionalização futura.
- **Usabilidade em mesa:** botões grandes, alto contraste e leitura à distância.

## Documentação

- [`docs/requisitos.md`](docs/requisitos.md): requisitos funcionais e não funcionais, roadmap em fases, fluxo de telas da Fase 1 e itens em aberto.
- [`AGENTS.md`](AGENTS.md): orientações para agentes de IA que trabalham neste repositório.

## Licença

Este projeto **não possui licença de código aberto**. Todos os direitos reservados: o código pode ser visualizado, mas não pode ser copiado, modificado ou redistribuído sem autorização.
