# Erros sem código técnico na tela: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** nenhuma tela mostra código ou mensagem interna de erro (`too-small`, `Photo too small: 300x200`, mensagens do motor ONNX ou de rede), nem em desenvolvimento. Só os textos em PT-BR de `data.ts`.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Os códigos internos (`AnalysisErrorCode`) continuam no código para escolher o texto; só não aparecem na tela.
- Um comando por vez: `npx jest src/features/diagnosis --maxWorkers=2`, `npx tsc --noEmit`, `npx expo lint`.
- Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`.

## Tarefa 1: uma só tradução de erro

**Criar:** `src/features/diagnosis/analysisFailure.ts` e `__tests__/analysisFailure.test.ts`.

- `toAnalysisFailure(error: unknown): AnalysisFailure`: `AnalysisError` devolve o `code`; `ModelsUnavailableError` devolve `'models'`; qualquer outro devolve `'unreadable'`.
- `engineFailure(error: Error): AnalysisFailure`: `ModelsUnavailableError` devolve `'models'`; qualquer outro devolve `'engine'`.
- `logAnalysisError(error: unknown): void`: só em `__DEV__`, `console.log('[vision]', error)`, para o detalhe continuar no terminal sem abrir o LogBox na tela.

- [x] Testes que falham, um por regra; implementar; os testes passam.

## Tarefa 2: telas

**Alterar:** `components/AnalysisFlow/PhotoStep.tsx`, `screens/VisionLabScreen/index.tsx`, `data.ts`, `__tests__/ResultScreen.test.tsx`.

- `PhotoStep`: remover o bloco `__DEV__` que mostra `outcome.detail` e o campo `detail`. Usar as funções da tarefa 1. Registrar com `logAnalysisError` uma vez por falha, ao recebê-la (falha do motor: num efeito), nunca durante o render.
- `VisionLabScreen`: falhas do motor e da análise mostram `ANALYSIS_ERRORS[...].title` e `.description`; o detalhe vai para `logAnalysisError`. Remover `VISION_LAB_TEXTS.failed` se ficar sem uso. Na linha do resultado, tirar o `rawClass`.
- `Tamanho da foto: 300 × 200 px` continua no erro de foto pequena.

- [x] Teste que falha: com `AnalysisError('too-small', 'Photo too small: 300x200', ...)`, a tela mostra `Foto muito pequena` e não mostra `too-small` nem `Photo too small`. O mesmo para um erro `'engine'` com a mensagem `out of memory`.
- [x] Implementar; os testes passam.

## Tarefa 3: conferência

- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos; `npx jest src/features/diagnosis --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
