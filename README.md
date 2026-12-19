# FAMACHApp Native

Migração do [FAMACHApp PWA](../famachapp-pwa) para Expo / React Native sobre o
[`tempest-react-native-sdk`](https://www.npmjs.com/package/tempest-react-native-sdk).

Stack: Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript estrito.

## Como rodar

```bash
npm install
npx expo start
```

## Verificações

```bash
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
│   ├── _layout.tsx       providers + Stack com gate do onboarding
│   ├── onboarding.tsx
│   └── (tabs)/           Home, Histórico, Gestão, Perfil
├── core/
│   ├── constants/        app.ts, routes.ts
│   └── providers/        AppProviders (SDK + tema da marca)
├── features/<feature>/
│   ├── screens/<Screen>/ index.tsx + styles.module.ts
│   ├── components/
│   ├── hooks/
│   ├── data/             textos e conteúdo estático
│   └── index.ts          API pública da feature
├── layouts/      AppTabs (abas do PWA sobre o AppTabs do SDK)
├── shared/       componentes usados por mais de uma feature
└── styles/       tokens da marca + overrides do tema do SDK
```

- **Tema:** `styles/brandTheme.ts` passa o verde da marca e o par
  vermifugar / não vermifugar (`danger` / `success`) ao `createTheme` do SDK,
  em claro e escuro. A preferência (claro / escuro / sistema) é persistida
  pelo SDK.
- **Navegação:** `Stack.Protected` no `_layout.tsx` mostra o onboarding até
  `completeOnboarding`; depois, as abas. O Perfil reabre o guia com
  `resetOnboarding`.
- **Onboarding:** substitui a página `/info` do PWA. Usa os slides do SDK, com
  indicador de passos animado pelo scroll (Reanimated).

## Status da migração

| Tela do PWA | Native |
| --- | --- |
| `/info` | Onboarding ✅ |
| `/profile` | Perfil (tema + guia) — parcial |
| `/`, `/history`, `/management` | placeholders |
