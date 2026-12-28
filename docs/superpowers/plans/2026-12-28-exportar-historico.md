# Exportar análises para o especialista: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir. Issue #9, em cima da #8.

**Objetivo:** com o perfil "Analista", exportar o histórico (a lista filtrada ou os cartões selecionados) em um `.zip` com planilha e imagens, pelo compartilhamento do sistema. Com o perfil comum, nada muda.

**O que já existe:** `createZip` e `writeXlsx` em `tempest-react-native-sdk/utils`; `share` em `tempest-react-native-sdk/share` (nunca rejeita: devolve `{ shared, unsupported, cancelled, error? }`); `useAppStore` com `userType`; `expo-sharing` já instalado. Leia os tipos instalados antes de usar cada API.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não alterar o PWA nem o SDK. Sem build nativo nem emulador.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Textos da tela em PT-BR, em `src/features/history/data.ts`. Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`.
- Erro técnico não aparece na tela: aviso simples ao usuário e `console.warn` só em `__DEV__`.

## Tarefa 1: planilha

**Criar:** `src/features/history/export/recordsToXlsx.ts` e `src/features/history/export/__tests__/recordsToXlsx.test.ts`.

- Colunas, nesta ordem: ID, Data, Hora, ID Animal, Espécie, Recomendação, Confiança Classificação (%), Confiança Detecção (%), Score Analista, Validado, Observações.
- Exportar também a função pura que monta a linha de um registro, para testar sem abrir o arquivo.
- Data `dd/mm/aaaa` e hora `hh:mm:ss`, em `pt-BR` e horário local. Espécie e recomendação pelos rótulos de `format.ts`.
- Confianças como número de 0 a 100 com até 2 casas, truncadas e não arredondadas (0,99999 vira 99.99), sem sobra de ponto flutuante. Reaproveitar a lógica de `truncateDecimal` de `format.ts` (exportar uma função de lá, sem duplicar). Valor não finito vira `null`.
- `detection` nulo: célula `null`. `vetScore` nulo: célula `null` e "Validado" `Não`; com nota: número e `Sim`.

- [x] Testes que falham: cabeçalho; linha completa com números como `number`; `detection` e `vetScore` nulos; truncamento; bytes do `.xlsx` começam com `PK`.
- [x] Implementar; os testes passam.

## Tarefa 2: arquivo ZIP

**Criar:** `src/features/history/export/exportHistory.ts`, `src/features/history/export/index.ts` e `src/features/history/export/__tests__/exportHistory.test.ts`. **Alterar:** `jest/fakeFileSystem.js`.

- `exportHistory(records, { onProgress }): Promise<ExportOutcome>`, com `ExportOutcome = 'shared' | 'cancelled'`. Falha lança `ExportError` com `code: 'too-large' | 'unsupported' | 'failed'` e `cause`.
- Conteúdo: `famacha.xlsx` e `imagens/<id>_original.<ext>` e `imagens/<id>_crop.<ext>`. `<id>` com caracteres fora de `[a-zA-Z0-9_-]` trocados por `_`; `<ext>` é a extensão do arquivo gravado, ou `jpg`.
- Imagem nula ou que não existe mais no aparelho é ignorada; a linha continua na planilha.
- **Memória:** o `createZip` guarda as fotos e o arquivo final inteiros na memória. Antes de ler qualquer foto, somar `File.size`; acima de `MAX_EXPORT_BYTES = 150 * 1024 * 1024`, lançar `too-large`. Ler as fotos uma por vez, sem `Promise.all`.
- Gravar em `Paths.cache/exports/famachapp-historico-AAAA-MM-DD.zip`, com a data local. No começo de cada exportação, apagar a pasta `exports` e recriar. Não apagar logo depois do `share`: no Android ele pode resolver antes de o outro app ler o arquivo.
- Compartilhar com `share({ title: 'Histórico FAMACHA', files: [{ uri, mimeType: 'application/zip', uti: 'public.zip-archive' }] })`. `unsupported` vira `ExportError('unsupported')`; `error` vira `ExportError('failed')`.
- `onProgress` recebe um inteiro de 0 a 100 e só é chamado quando o inteiro muda (o `createZip` avisa a cada 64 KB).
- `jest/fakeFileSystem.js`: guardar `Uint8Array` sem converter em texto e acrescentar `bytes()` e `size`. O comportamento atual com texto não muda; `historyRepo.test.ts` continua passando.

- [x] Testes que falham (com `share` simulado e o fake de arquivos): caminhos das entradas e bytes de cada foto corretos para dois registros; imagem nula e imagem ausente; nome com a data local; exportação anterior apagada; `too-large` sem ler nenhuma foto; `unsupported`, `cancelled` e `error`; progresso sem valores repetidos e terminando em 100.
- [x] Implementar; os testes passam.

## Tarefa 3: tela de histórico

**Criar:** `src/features/history/components/ExportProgress/` (`index.tsx` e `styles.module.ts`). **Alterar:** `components/RecordCard/`, `screens/HistoryScreen/`, `data.ts`, `__tests__/HistoryScreen.test.tsx`, todos em `src/features/history`.

- Exportação e seleção só existem com `userType === 'analista'` e fora da web (`Platform.OS !== 'web'`). As abas ficam montadas: se o perfil mudar para comum durante a seleção, ela some e é descartada.
- `AppBar` normal: ações "Selecionar análises" e "Exportar histórico", só ícone, com rótulo de acessibilidade, ambas desabilitadas quando a lista filtrada está vazia. "Exportar histórico" exporta a lista com busca e filtros aplicados.
- Modo de seleção: entra pelo botão "Selecionar análises" (nada marcado) ou por toque longo em um cartão (já marcado).
  - `AppBar` com "Cancelar seleção", contador (`Nenhuma selecionada`, `1 selecionada`, `N selecionadas`) e "Exportar selecionadas", desabilitada com zero.
  - Busca e filtros ficam ocultos, para a seleção não incluir cartões fora da tela.
  - Tocar no cartão marca ou desmarca; não abre o detalhe.
  - Voltar do Android cancela a seleção em vez de sair, só com a tela em foco (`useFocusEffect` do `expo-router`).
- `RecordCard` ganha `selected?: boolean` e `onLongPress?`. Com `selected` definido: `accessibilityRole="checkbox"`, `accessibilityState={{ checked: selected }}`, borda de destaque e ícone de marcado, sem depender só da cor. Sem `selected`, tudo como hoje.
- Durante a exportação: `ExportProgress` abaixo da `AppBar`, com `Progress` do SDK e o texto `Preparando exportação…`; ações e cartões desabilitados. Trava com `useRef`, como em `MetadataForm`, contra toque duplo.
- Fim com `shared`: sai da seleção. `cancelled`: mantém a seleção, sem aviso. Falha: mantém a seleção e mostra um toast de erro:
  - `too-large`: `São fotos demais para um arquivo só. Filtre ou selecione menos análises.`
  - `unsupported`: `Este aparelho não permite compartilhar o arquivo.`
  - `failed`: `Não foi possível exportar as análises. Tente novamente.`
- Ícones do `@solar-icons/react-native/linear`, como os demais; confira se o nome existe em `node_modules/@solar-icons/react-native/dist/icons/linear`.
- Se a tela passar de umas 250 linhas, mover o estado de seleção e exportação para hooks em `screens/HistoryScreen/`.

- [x] Testes que falham (`exportHistory` simulado; redefinir `useAppStore` para `comum` no `beforeEach`; envolver em `ToastProvider`):
  - comum: nenhuma das ações aparece e o toque longo não seleciona;
  - analista: exporta só os registros da busca ativa; lista vazia desabilita as duas ações;
  - seleção pelo botão e por toque longo, contador, desmarcar, cancelar, e exportar só os marcados;
  - na seleção, tocar não navega;
  - toque duplo chama `exportHistory` uma vez;
  - falha mostra o aviso e mantém a seleção; sucesso sai da seleção;
  - perfil trocado para comum durante a seleção descarta a seleção.
- [x] Implementar; os testes passam.

## Tarefa 4: README e conferência

- [x] `README.md`: na linha de `/history`, dizer que o perfil Analista exporta as análises em ZIP (planilha e imagens). Só isso.
- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [x] `npx jest src/features/history src/features/diagnosis --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
