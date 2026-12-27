# FAMACHApp Native

Migração do [FAMACHApp PWA](../famachapp-pwa) para Expo / React Native sobre o
[`tempest-react-native-sdk`](https://www.npmjs.com/package/tempest-react-native-sdk).

Stack: Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript estrito.

## Como rodar

```bash
npm install
cp .env.example .env.local # opcional: ajuste as variáveis EXPO_PUBLIC_* para o ambiente
npx expo start
```

## Verificações

```bash
npm test           # testes Jest (--maxWorkers=2)
npx tsc --noEmit   # typecheck
npx expo lint      # lint
npx expo-doctor    # dependências e config
```

## Arquitetura

Segue o padrão do projeto `pokedex`. Componentes, tema e preferências vêm do
SDK; o app só guarda o que é dele.

```
src/
├── app/          rotas do Expo Router — só reexportam telas das features
│   ├── _layout.tsx       providers + ErrorBoundary raiz + Stack com gate do onboarding
│   ├── +not-found.tsx    tela 404 com NotFoundPage do SDK
│   ├── onboarding.tsx
│   ├── camera.tsx        câmera em tela cheia (CameraPreview + PermissionPage)
│   ├── result.tsx        prévia das fotos capturadas ou escolhidas
│   ├── result/[id].tsx   detalhe de uma análise salva no histórico
│   └── (tabs)/           Home, Histórico, Gestão, Perfil
├── core/
│   ├── constants/        app.ts, routes.ts
│   └── providers/        AppProviders (SDK + tema da marca)
├── features/
│   ├── diagnosis/        CameraScreen, ResultScreen, photoHandoff em memória
│   ├── history/          Histórico e detalhe persistentes
│   │   ├── storage/      database.ts (expo-sqlite), photos.ts (expo-file-system), historyRepo(.web).ts
│   │   └── historyStore.ts store do SDK ligado ao repositório
│   └── <feature>/
│       ├── screens/<Screen>/ index.tsx + styles.module.ts
│       ├── components/
│       ├── hooks/
│       ├── data/         textos e conteúdo estático
│       └── index.ts      API pública da feature
├── layouts/      AppTabs (abas do PWA sobre o AppTabs do SDK)
├── shared/
│   ├── components/       RouteErrorBoundary, MigrationPlaceholder
│   ├── hooks/            useGalleryPicker
│   └── stores/           appStore (tipo de usuário persistido)
└── styles/       tokens da marca + overrides do tema do SDK
```

- **Tema:** `styles/brandTheme.ts` passa o verde da marca e o par
  vermifugar / não vermifugar (`danger` / `success`) ao `createTheme` do SDK,
  em claro e escuro. A preferência (claro / escuro / sistema) é persistida
  pelo SDK.
- **Navegação:** `Stack.Protected` no `_layout.tsx` mostra o onboarding até
  `completeOnboarding`; depois, as abas e as rotas `camera` / `result`. O Perfil
  reabre o guia com `resetOnboarding`.
- **Onboarding:** substitui a página `/info` do PWA. Usa os slides do SDK, com
  indicador de passos animado pelo scroll (Reanimated).
- **Diagnóstico (`diagnosis`):** a `CameraScreen` gerencia permissão via
  `PermissionPage`, captura fotos com o `CameraPreview` do SDK e entrega em
  memória via `photoHandoff` para a `ResultScreen` (prévia). A galeria usa
  `useGalleryPicker` — que segue no `expo-image-picker` por causa da seleção
  múltipla — e também envia para `/result`.
- **Erros e 404:** cada tela exporta `RouteErrorBoundary` como `ErrorBoundary`
  (mantendo a barra de abas nas abas), o `_layout.tsx` raiz envolve o
  `RootNavigator` com o `ErrorBoundary` do SDK dentro de `AppProviders`, e
  `+not-found.tsx` renderiza `NotFoundPage`.

## Status da migração

| Tela do PWA | Native |
| --- | --- |
| `/info` | Onboarding ✅ |
| `/` | Home ✅ (câmera e galeria) |
| `/camera` | Câmera ✅ (permissão, flash e captura) |
| `/result` | Prévia ✅ (somente prévia; análise por IA pendente) |
| `/profile` | Perfil ✅ (tema, tipo de usuário e sobre; conta, sincronização e notificações dependem do login) |
| `/history`, `/result/:id` | Histórico ✅ (com dados de exemplo em desenvolvimento, gravados no aparelho; criação pela análise pendente) |
| `/management` | placeholder |
| 404 / erros de tela | `+not-found` e `ErrorPage` ✅ |
