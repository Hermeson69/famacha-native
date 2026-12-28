# Nota do especialista no cartão FAMACHA: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir. Issue #8.

**Objetivo:** com o perfil "Analista", marcar o nível FAMACHA (1 a 5) na análise nova e no detalhe de uma análise salva. Com o perfil comum, nada muda.

**O que já existe:** `useAppStore` com `userType` (`@/shared/stores/appStore`), `vetScore` em `AnalysisRecord` e `AnalysisPatch`, gravação em `HistoryRepo.save` e `update`, filtros por nível e "Validados". Não alterar o repositório, o banco, os filtros nem o `appStore`.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não alterar o PWA nem o SDK. Sem build nativo nem emulador.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Textos da tela em PT-BR, em `src/features/history/data.ts`. Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`.
- A nota nunca altera `classification` (recomendação e confiança do modelo).

## Tarefa 1: escala selecionável

**Alterar:** `src/features/history/components/FamachaScale/index.tsx` e `styles.module.ts`, `src/features/history/data.ts`, `src/features/history/index.ts`.

- `FamachaScale` ganha `onChange?: (next: VetScore) => void`, no mesmo padrão do `onToggle` de `SpeciesCards`. Não criar um segundo componente nem duplicar cores e estilos.
- Sem `onChange`: visual e acessibilidade iguais aos de hoje.
- Com `onChange`:
  - o container externo deixa de ser `accessible`, senão o leitor de tela não alcança as opções;
  - a linha das células tem `accessibilityRole="radiogroup"` e `accessibilityLabel` `Pontuação FAMACHA do analista`;
  - cada célula é um `Pressable` com `accessibilityRole="radio"`, `accessibilityLabel` `FAMACHA 1` a `FAMACHA 5` (reaproveitar `HISTORY_TEXTS.famachaLevel`) e `accessibilityState={{ checked: active }}`, com retorno visual ao pressionar;
  - a altura atual de 56 já atende à área de toque; não reduzir.
- Tocar no nível já marcado não desmarca (igual ao PWA).
- Atualizar o comentário do componente, que hoje diz "Read-only".
- Exportar `FamachaScale` em `src/features/history/index.ts`.

- [ ] Implementar.

## Tarefa 2: análise salva

**Alterar:** `src/features/history/components/MetadataForm/index.tsx`, `src/features/history/screens/AnalysisDetailScreen/index.tsx`, `src/features/history/__tests__/AnalysisDetailScreen.test.tsx`.

- `MetadataForm` lê `userType` do `useAppStore` e guarda `vetScore` em estado local, iniciado com `record.vetScore`.
- Analista: a escala selecionável aparece no formulário, entre `AnimalFields` e o botão "Salvar alterações". Mudar a nota habilita o botão.
- O patch leva `vetScore` só para o analista. Para o comum continua exatamente `{ animalId, species }`.
- `AnalysisDetailScreen`: a escala só de leitura no fim do cartão aparece só para o perfil comum, para não haver duas escalas na tela.
- Falha ao salvar mantém a nota escolhida na tela, como já acontece com os outros campos. Nota trocada durante o salvamento não pode se perder.

- [ ] Testes que falham (redefinir `useAppStore` para `comum` no `beforeEach`):
  - comum: há a escala de leitura, nenhum `radio`, e o patch não tem `vetScore`;
  - analista, pendente: 5 opções, nenhuma marcada; marcar 3 e salvar chama `update` com `{ animalId, species, vetScore: 3 }`, e depois o 3 segue marcado e o botão desabilita;
  - analista, nota 4: 4 marcado; trocar para 2 e salvar envia `vetScore: 2`;
  - analista, falha ao salvar: aviso de erro, nota escolhida continua marcada e o botão continua habilitado.
- [ ] Implementar; os testes passam.

## Tarefa 3: análise nova

**Alterar:** `src/features/diagnosis/components/AnalysisFlow/PhotoStep.tsx`, `src/features/diagnosis/__tests__/ResultScreen.test.tsx`.

- Estado `vetScore: VetScore | null`, iniciado em `null`. Para o analista, `FamachaScale` com `onChange` dentro do cartão do `AnimalFields`, abaixo dele.
- `add` recebe a nota escolhida para o analista e `null` para o comum. Marcar é opcional: "Salvar análise" não depende da nota.
- Com várias fotos, cada foto começa sem nota.

- [ ] Testes que falham (redefinir `useAppStore` para `comum` no `beforeEach`):
  - comum: nenhum `radio`, e `add` recebe `vetScore: null`;
  - analista: marcar 2 e salvar chama `add` com `vetScore: 2` e a `classification` intacta;
  - analista sem marcar: `add` com `vetScore: null`;
  - analista com duas fotos: a nota da primeira não passa para a segunda.
- [ ] Implementar; os testes passam.

## Tarefa 4: README e conferência

- [ ] `README.md`: nas linhas de `/result` e de `/history`, `/result/:id`, dizer que o perfil Analista pode marcar o nível FAMACHA (1 a 5). Só isso.
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [ ] `npx jest src/features/history src/features/diagnosis --maxWorkers=2` passa.
- [ ] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
