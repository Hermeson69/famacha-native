# WebView da visão: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** a página da visão abre sem os dois erros já vistos no Expo Go: `Top OS ($$EXPO_DOM_HOST_OS) is not defined` e `Call to function 'DomWebView.injectJavaScript' has been rejected`.

**Causas:**
- `Top OS`: com `useExpoDOMWebView: false`, a `react-native-webview` entrega `injectedObjectJson` à página com `evaluateJavascript`, que é assíncrono e pode chegar depois do script que o lê. A `@expo/dom-webview` usa uma interface síncrona, sem essa corrida.
- `injectJavaScript`: o `expo/build/dom/webview-wrapper` envia as props num efeito, que pode rodar antes de a view nativa existir. A `@expo/dom-webview` devolve uma promessa rejeitada que ninguém trata. Perder essa mensagem é inofensivo: o Expo reenvia as props quando a página avisa que está pronta (`$$dom_ready`).

**Solução:** voltar para a `@expo/dom-webview` e interpor, pelo Metro, um componente nosso que trata a rejeição. Claude já removeu `react-native-webview` do `package.json`.

## Restrições globais

- Não instalar nem remover pacotes; não mexer em `package.json`, `package-lock.json`, `app.json` nem em `node_modules`; não fazer commit nem push.
- Não esconder o erro com `LogBox` nem com tratador global de promessas.
- Máquina modesta: um comando por vez, só `npx jest src/features/diagnosis --maxWorkers=2`, `npx tsc --noEmit` e `npx expo lint`. Sem servidor, build nativo ou emulador.
- Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`.

## Tarefa 1: componente que trata a rejeição

**Criar:** `src/features/diagnosis/vision/SafeDomWebView.tsx` e `vision/__tests__/SafeDomWebView.test.tsx`.

- Exporta `WebView` (mesmo nome do pacote), que renderiza a `WebView` de `@expo/dom-webview` repassando todas as props, com `ref` do tipo `DomWebViewRef`.
- O `ref` expõe `scrollTo`, `injectJavaScript` e `reload`, encaminhados à view interna. Só a promessa de `injectJavaScript` tem a rejeição tratada; os tipos dizem `void`, mas em tempo de execução vem uma promessa: usar `Promise.resolve(...)`. Sem view interna, não faz nada.
- Comentário curto com o porquê (props enviadas antes de a view existir; reenviadas em `$$dom_ready`).

- [x] Testes que falham, com `@expo/dom-webview` simulada: `injectJavaScript` rejeitado não gera rejeição não tratada; o script chega à view interna; `reload` e `scrollTo` são encaminhados; as props são repassadas.
- [x] Implementar; os testes passam.

## Tarefa 2: ligar no Metro e voltar à WebView padrão

**Alterar:** `metro.config.js`, `vision/useVisionEngine.tsx`.

- `metro.config.js`: `config.resolver.resolveRequest` que, só quando `moduleName === '@expo/dom-webview'` e `context.originModulePath` termina em `expo/(build|src)/dom/webview/ExpoDOMWebView.(js|ts|tsx)` (aceitar `/` e `\`), resolve para o caminho absoluto de `SafeDomWebView.tsx` com `{ type: 'sourceFile', filePath }`. Todo o resto: o `resolveRequest` que já existia na configuração, se houver, senão `context.resolveRequest`. Manter o que o arquivo já faz com `wasm`.
- `useVisionEngine.tsx`: tirar `useExpoDOMWebView: false` e o comentário sobre `react-native-webview`; manter `style` e `scrollEnabled: false`.

- [x] Implementar. Nenhuma referência a `react-native-webview` ou `useExpoDOMWebView` em `src/` nem em `metro.config.js`.

## Tarefa 3: conferência

- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos; `npx jest src/features/diagnosis --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
