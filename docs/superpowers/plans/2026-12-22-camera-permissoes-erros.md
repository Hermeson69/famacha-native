# Câmera, permissões e páginas de erro — Implementation Plan

> **For agentic workers:** execute task by task, in order, ticking the checkboxes (`- [ ]`). Stop and report if a step does not give the expected result.

**Goal:** Capturar ou escolher fotos e vê-las numa prévia, com telas de permissão, 404 e erro.

**Architecture:** Rotas em `src/app` só reexportam telas. A feature nova `diagnosis` contém câmera, prévia e a passagem de fotos em memória. Permissão e telas de status vêm do SDK.

**Tech Stack:** Expo SDK 58, Expo Router, `expo-camera`, `tempest-react-native-sdk` 0.2.0, `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-22-camera-permissoes-erros-design.md`

## Global Constraints

- Leia `AGENTS.md`. Docs da câmera: https://docs.expo.dev/versions/v58.0.0/sdk/camera/
- Pacotes: `npx expo install`; nunca `npm audit fix`. Não crie `ios/` nem `android/`.
- **Não faça commit, push nem altere `../tempest-react-native-sdk` ou `../famachapp-pwa`** (o PWA é só referência de leitura).
- Máquina modesta (i3, 16 GB): sem emulador, build nativo ou reinstalação do `node_modules`. Jest só nos arquivos alterados, com `--maxWorkers=2`. Relate o que não foi verificado.
- Padrão do repo: `index.tsx` + `styles.module.ts` com `createStyles(theme)`, textos em `data.ts`, ícones de `@solar-icons/react-native/linear/<nome>`, comentários TSDoc em inglês, textos ao usuário em PT-BR.
- Cores só de `theme.colors` ou `@/styles`; sobre a câmera use `FIXED_COLORS.scrim` e `FIXED_COLORS.onBrand`.
- Testes em `__tests__/` ao lado do código, nunca em `src/app`. O `render` do Testing Library 14 é assíncrono: use `await`.
- Se o `tsc` recusar uma rota nova, regenere os tipos com `npx expo customize tsconfig.json` e confira que `tsconfig.json` não mudou.

## Review Focus

1. Toque duplo na captura: uma só foto e uma só navegação (Task 2).
2. A captura falha: aviso e botão liberado de novo (Task 2).
3. A câmera não inicia: mensagem com "Tentar novamente", não tela preta (Task 2).
4. `/result` aberta sem fotos: estado vazio com volta ao início (Task 3).
5. Cancelar a galeria em "Refazer": as fotos atuais permanecem (Task 3).

---

### Task 1: Dependências, configuração e passagem de fotos

**Files:**
- Modify: `package.json`, `app.json`, `src/core/constants/routes.ts`
- Create: `jest.config.js`, `src/features/diagnosis/photoHandoff.ts`
- Test: `src/features/diagnosis/__tests__/photoHandoff.test.ts`

**Interfaces — Produces:**
```ts
export type Photo = { uri: string; width: number; height: number };
export type PhotoHandoff = { source: 'camera' | 'gallery'; photos: Photo[] };
export function putPhotoHandoff(handoff: PhotoHandoff): void; // replaces the pending one
export function peekPhotoHandoff(): PhotoHandoff | null;      // does not clear
export function clearPhotoHandoff(): void;
```
`routes.camera = '/camera'`, `routes.result = '/result'`.

- [x] **Step 1:** `npx expo install expo-camera`. Depois, como dev: `jest-expo`, `jest`, `@types/jest` (via `npx expo install ... -- --save-dev`) e `@testing-library/react-native@^14.1.1`, `test-renderer@^1`, `@react-native/jest-preset@0.88.2` (via `npm install -D`).
- [x] **Step 2:** `jest.config.js` com `preset: 'tempest-react-native-sdk'` e o alias `@/` igual ao do `tsconfig.json`; preserve os `moduleNameMapper` do preset. Script `"test": "jest --maxWorkers=2"`.
- [x] **Step 3:** Em `app.json`, adicione o plugin e bloqueie o microfone (o `expo-image-picker` também o pede):
```json
["expo-camera", {
  "cameraPermission": "O FAMACHApp usa a câmera para fotografar a mucosa ocular do animal.",
  "microphonePermission": false,
  "recordAudioAndroid": false,
  "barcodeScannerEnabled": false
}]
```
`"android": { "blockedPermissions": ["android.permission.RECORD_AUDIO"] }`
- [x] **Step 4:** Teste que falha: `peek` devolve `null` no início; após `put`, devolve o mesmo valor em duas leituras; um segundo `put` substitui; `clear` volta a `null`.
- [x] **Step 5:** Implemente `photoHandoff.ts` (variável de módulo) e as rotas.
- [x] **Step 6:** `npx jest src/features/diagnosis --maxWorkers=2` → PASS; `npx expo config --type public` → sem erro.

### Task 2: Tela da câmera

**Files:**
- Create: `src/app/camera.tsx`; em `src/features/diagnosis/`: `screens/CameraScreen/{index.tsx,styles.module.ts}`, `data.ts`, `index.ts`
- Modify: `src/app/_layout.tsx` (`camera` no grupo com onboarding concluído), `HomeScreen/index.tsx` (Câmera → `router.push(routes.camera)`)
- Test: `src/features/diagnosis/__tests__/CameraScreen.test.tsx`

**Interfaces — Consumes:** Task 1. **Produces:** `CameraScreen` e `CAMERA_TEXTS`.

Referência visual: `../famachapp-pwa/src/features/diagnosis/pages/CameraPage/`. Sem pílula de luminosidade e sem barra de luz.

- [x] **Step 1:** Testes que falham, com `expo-camera` e `expo-router` mockados:
  - permissão não concedida: mostra "Permitir" **e** "Fechar câmera"
  - "Capturar foto" fica desabilitado até `onCameraReady`
  - dois toques seguidos: `takePictureAsync` chamado 1 vez, `router.replace('/result')` 1 vez, handoff `{ source: 'camera', photos: [{ uri, width, height }] }`
  - `takePictureAsync` rejeita: toast "Não foi possível capturar a foto. Tente novamente." e botão habilitado
  - `onMountError`: mostra "Não foi possível abrir a câmera"; "Tentar novamente" remonta a câmera
- [x] **Step 2:** `export function CameraScreen()`:
  - `PermissionPage` (`tempest-react-native-sdk/screens`) com `permission="camera"` e `rationale` "Precisamos da câmera para fotografar a mucosa ocular do animal." só quando a permissão ainda pode ser pedida. Se estiver bloqueada, deixe o texto padrão do SDK, que orienta a abrir os ajustes: decida com `usePermissionStatus('camera')`.
  - Dentro dela, `CameraView` traseira em tela cheia, montada só com a tela em foco (`useIsFocused`), `takePictureAsync({ quality: 0.92 })`.
  - Trava do toque duplo com `useRef`, não só com estado.
  - Moldura quadrada central: `min(70% da largura, 70% da altura, 360)`, borda 3, raio 24, exterior escurecido a 55%.
  - Botão "Fechar câmera" (40×40, topo esquerdo, dentro da área segura) sempre por cima, inclusive da permissão e do erro: `router.back()` ou, sem histórico, `router.replace(routes.home)`.
  - Botão de flash (topo direito) alterna `enableTorch`; rótulos "Ligar flash" / "Desligar flash".
  - Captura: botão 76, anel 60, rótulo "Capturar foto".
- [x] **Step 3:** Rota, `Stack.Screen` e Home; remova `HOME_PENDING_TEXTS.camera`.
- [x] **Step 4:** `npx jest src/features/diagnosis --maxWorkers=2` → PASS.

### Task 3: Prévia das fotos

**Files:**
- Create: `src/app/result.tsx`, `src/features/diagnosis/screens/ResultScreen/{index.tsx,styles.module.ts}`
- Move: `src/features/home/hooks/useGalleryPicker.ts` → `src/shared/hooks/useGalleryPicker.ts` (duas features usam)
- Modify: `src/app/_layout.tsx`, `HomeScreen/index.tsx`, `src/features/home/data.ts`, `diagnosis/{data,index}.ts`
- Test: `src/features/diagnosis/__tests__/ResultScreen.test.tsx`

**Interfaces — Consumes:** `photoHandoff` da Task 1; `useGalleryPicker(onPick)` com a assinatura atual.

- [x] **Step 1:** Testes que falham:
  - sem handoff: "Nenhuma foto selecionada" e "Voltar ao início" → `router.replace('/')`
  - 1 foto: botão "Usar foto"; 3 fotos: "Usar 3 fotos" e o contador "1 de 3"
  - "Usar foto": toast "A análise ainda está sendo migrada do PWA."
  - "Refazer" com origem câmera → `router.replace('/camera')`
  - "Refazer" com origem galeria: nova escolha troca as fotos; cancelar mantém as atuais
- [x] **Step 2:** `export function ResultScreen()`: lê `peekPhotoHandoff()` uma vez no estado inicial e chama `clearPhotoHandoff()` ao desmontar. `AppBar` com título "Prévia" e voltar. Fotos com `expo-image` (`contentFit="contain"`) em `FlatList` horizontal paginada. Botões do SDK: "Refazer" (`secondary`) e "Usar foto" (`primary`), dentro da área segura.
- [x] **Step 3:** Na Home, a galeria faz `putPhotoHandoff({ source: 'gallery', photos })` e `router.push(routes.result)`. Remova `HOME_PENDING_TEXTS`.
- [x] **Step 4:** `npx jest src/features/diagnosis --maxWorkers=2` → PASS.

### Task 4: 404, erro de tela e documentação

**Files:**
- Create: `src/app/+not-found.tsx`, `src/shared/components/RouteErrorBoundary/index.tsx`
- Modify: `src/app/_layout.tsx`, todas as telas em `src/app`, `src/shared/components/index.ts`, `README.md`
- Test: `src/shared/components/RouteErrorBoundary/__tests__/RouteErrorBoundary.test.tsx`

**Interfaces — Produces:** `RouteErrorBoundary({ error, retry }: ErrorBoundaryProps)`, tipo de `expo-router`.

- [ ] **Step 1:** Teste que falha: mostra "Algo deu errado"; "Tentar de novo" chama `retry`; "Voltar ao início" chama `router.replace('/')`; com `__DEV__` falso, `error.message` não aparece.
- [ ] **Step 2:** Implemente sobre `ErrorPage` do SDK, com `showDetails={__DEV__}`.
- [ ] **Step 3:** Cada tela, inclusive as das abas, exporta `RouteErrorBoundary as ErrorBoundary`, para a barra de abas continuar visível. **Não** exporte no `_layout.tsx` raiz: ali ficaria fora do `AppProviders`, sem tema. No raiz, envolva `RootNavigator` (dentro do `AppProviders`) com o `ErrorBoundary` do SDK, com `ErrorPage` de fallback e só `reset`; o fallback precisa também esconder a splash.
- [ ] **Step 4:** `+not-found.tsx` renderiza `NotFoundPage` do SDK com a descrição "A página que você procura não existe ou foi removida."
- [ ] **Step 5:** Atualize no README a tabela de migração, a arquitetura (`diagnosis`) e `npm test`.
- [ ] **Step 6:** Um de cada vez: `npx jest --maxWorkers=2`, `npx tsc --noEmit`, `npx expo lint`, `npx expo install --check` → todos sem erro.

## Verificação manual (usuário, em aparelho)

Permitir, negar e bloquear a câmera; capturar com e sem flash; fechar e reabrir; galeria com uma e várias fotos; abrir uma rota inexistente.
