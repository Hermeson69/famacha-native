# Foto pequena: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** parar de recusar fotos que o detector consegue ler, avisar quando a resolução é baixa e mostrar o tamanho medido quando a foto for recusada.

**Causa:** `MIN_SOURCE_SIDE = 640` veio do PWA, de quando o detector lia 640×640. O modelo atual lê 320×320 (manifest da API, `input_size: 320`). O limite não pode sumir: miniaturas (56 a 164 px) já geraram recomendação errada com confiança alta.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não alterar o PWA nem o SDK. Não chamar a API real. Sem build nativo nem emulador.
- Máquina modesta: só `npx jest src/features/diagnosis --maxWorkers=2`, um comando por vez.
- Textos da tela em PT-BR, em `src/features/diagnosis/data.ts`. Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`.

## Tarefa 1: regra de tamanho

**Alterar:** `src/features/diagnosis/vision/constants.ts`, `vision/analyzePhoto.ts`, `vision/__tests__/analyzePhoto.test.ts`.

- `MIN_SOURCE_SIDE = 320` (comentário: entrada do detector atual) e novo `RELIABLE_SOURCE_SIDE = 640` (abaixo disso, analisa com aviso). Ajustar o comentário do arquivo que diz que os limites são iguais aos do PWA.
- `AnalysisErrorCode` ganha `'unreadable'`. `AnalysisError` ganha o terceiro parâmetro opcional `readonly sourceSize?: { width: number; height: number }`.
- Largura ou altura medida que não seja um número finito maior que zero: `AnalysisError('unreadable', ...)`, nunca `too-small`.
- `too-small`: mensagem com o tamanho medido (`"300x200"`) e `sourceSize` preenchido.
- `PhotoAnalysis` ganha `isLowResolution: boolean`: maior lado da foto original menor que `RELIABLE_SOURCE_SIDE`.

- [ ] Testes que falham (maior lado): 319 recusa com `too-small` e `sourceSize`; 320 analisa com `isLowResolution: true`; 639 `true`; 640 `false`; medida 0 ou `NaN` dá `unreadable`. Nas recusas, `run` não é chamado.
- [ ] Implementar; os testes passam.

## Tarefa 2: tela

**Alterar:** `src/features/diagnosis/data.ts`, `components/AnalysisFlow/PhotoStep.tsx`, `components/AnalysisFlow/styles.module.ts` se preciso, `__tests__/ResultScreen.test.tsx`.

- `ANALYSIS_TEXTS.lowResolution`: `Foto de baixa resolução: o resultado pode ser menos confiável. Se puder, fotografe mais de perto com a câmera.` Aparece logo abaixo do `RecommendationCard` só quando `isLowResolution`. Cores do tema, legível nos temas claro e escuro.
- `ANALYSIS_TEXTS.measuredSize(width, height)`: `Tamanho da foto: 300 × 200 px`. Aparece no erro `too-small`, abaixo da descrição, para todos os usuários (não só em `__DEV__`).
- Descrição de `too-small`: `O maior lado precisa ter pelo menos 320 pixels. Escolha a foto original ou fotografe com a câmera do aparelho.`
- `AnalysisFailure` continua cobrindo todos os códigos, sem repetir `'unreadable'`.
- Salvar uma análise com aviso continua permitido e grava os mesmos campos de hoje.

- [ ] Testes que falham: aviso aparece com `isLowResolution: true` e não aparece com `false`; erro `too-small` mostra o tamanho medido. Atualizar os mocks existentes com o campo novo.
- [ ] Implementar; os testes passam.

## Tarefa 3: conferência

- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos; `npx jest src/features/diagnosis --maxWorkers=2` passa.
- [ ] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
