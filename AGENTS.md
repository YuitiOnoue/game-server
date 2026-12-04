This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck and the tests before declaring any task done (see *Project conventions* below).

## Project conventions (Auxiliar de Jogos)

The app is 100% offline and its UI and docs are in Portuguese (PT-BR). The spec with numbered requirements (RF/RNF) and the phased roadmap is `docs/requisitos/`: start at `docs/requisitos/README.md` (index and ID registry), then read `geral.md` and the file of the feature you are implementing in `funcionalidades/` (or `jogos/` for a specific game). Cite the RF numbers in commits. Never renumber an existing RF; a new feature takes the next free number and is added to the registry in the index.

- **Game rules live in pure TypeScript** in `src/domain/` (no React Native imports), each with a unit test next to it (`*.test.ts`).
- **Database:** `expo-sqlite` + Drizzle. Change `src/db/schema.ts`, then run `npm run db:generate` to create a migration in `drizzle/`. Never edit a migration that is already on `main`. New queries get an integration test in `src/db/__tests__/`, which runs against an in-memory SQLite with the app's migrations (`src/db/testing/`).
- **End-to-end tests** run on the web preview with Playwright (`e2e/`). Import `test` and `expect` from `./fixtures`, not from `@playwright/test`: the fixture fails a test on any browser console error. Each test starts with an empty database. New screen flows get an e2e test.
- **Checks before declaring a task done or opening a PR:**

```bash
npm run lint
npm run typecheck
npm test            # Jest: unit + integration
npm run test:e2e    # Playwright; starts the dev server on :8081 by itself
```

CI (`.github/workflows/ci.yml`) runs the same checks on every pull request and on pushes to `main`.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
