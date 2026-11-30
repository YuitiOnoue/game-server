# Auxiliar de Jogos

App mobile (Android e iOS), 100% offline, que ajuda a conduzir jogos presenciais em grupo: sessões, sorteio de times, dados e mais.

- Requisitos e roadmap: [`docs/requisitos.md`](docs/requisitos.md)
- Stack: React Native + Expo (SDK 58), TypeScript, Expo Router

## Rodando no celular

Pré-requisitos: Node.js LTS no computador e o app **Expo Go** no celular.

```bash
npm install
npx expo start
```

Leia o QR code exibido no terminal (Android: pelo Expo Go; iPhone: pela câmera). Celular e computador precisam estar na mesma rede Wi-Fi. Se não conectar, use `npx expo start --tunnel`.

## Scripts

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento |
| `npm run android` / `npm run ios` | Abre no emulador/simulador |
| `npm run web` | Prévia no navegador |
| `npm run lint` | Lint (ESLint) |
| `npm run typecheck` | Checagem de tipos (TypeScript) |

## Estrutura

```
src/
  app/          # telas (Expo Router: cada arquivo é uma rota)
  components/   # componentes de UI reutilizáveis
  constants/    # tema (cores, espaçamentos)
  hooks/        # hooks de UI
docs/           # documentação de requisitos
```

Diretriz de arquitetura: a lógica de jogo (sorteio de times, dados etc.) deve ficar em TypeScript puro, sem dependência de React Native, para facilitar testes e reaproveitamento.
