# Fotos ausentes no Histórico: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Problema:** no aparelho (Expo Go, Android), a foto do olho do animal não aparece nos cartões do Histórico.

**Causa provável (ainda não confirmada no aparelho):** banco e fotos ficam em pastas de raízes diferentes no Expo Go.
- O `expo-sqlite` grava em `filesDir/SQLite` (`SQLiteModule.kt`).
- `Paths.document` usa `appContext.persistentFilesDirectory`, que no Expo Go é uma pasta por projeto.
- Em 27/12/2026 o `app.json` ganhou `extra.eas.projectId`, o que pode mudar a identidade do projeto no Expo Go. As análises antigas continuam no banco, mas a pasta `analyses` passa a ser outra, sem as fotos.
- `toRecord` monta o caminho sem conferir se o arquivo existe, então a tela recebe um caminho morto e mostra um quadro vazio, sem nenhum aviso.

**Objetivo:** a tela nunca mostra quadro vazio, e o terminal do Metro diz por que a foto falhou, para confirmar a causa. Este plano não recupera fotos que ficaram na pasta antiga.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não apagar nem reescrever análises, fotos ou o banco. Não mudar o formato gravado nem a pasta das fotos.
- Sem build nativo nem emulador. Só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`. Nada técnico na tela.

## Tarefa 1: foto que não existe

**Alterar:** `src/features/history/storage/photos.ts`, `storage/historyRepo.ts`, `src/features/history/__tests__/historyRepo.test.ts`.

- Nova função em `photos.ts` que devolve o caminho da foto, ou `null` se o arquivo não existe. `toRecord` passa a usá-la para as duas imagens.
- Em `__DEV__`, um `console.warn` com o caminho procurado, uma vez por arquivo (não repetir a cada leitura da lista).
- O nome do arquivo no banco não muda: se a foto voltar a existir, ela volta a aparecer.

- [ ] Testes que falham: foto existente devolve o caminho; foto apagada devolve `null` em `list`, `getById` e `update`, sem alterar o que está gravado; o aviso sai uma vez por arquivo.
- [ ] Implementar; os testes passam.

## Tarefa 2: foto que existe mas não abre

**Alterar:** `src/features/history/components/RecordCard/index.tsx`, `components/AnalysisImageCard/index.tsx`, `src/features/history/__tests__/HistoryScreen.test.tsx`, `__tests__/AnalysisDetailScreen.test.tsx`.

- `onError` do `Image` (`expo-image`): trocar pela mesma indicação já usada quando não há imagem (ícone no cartão; ícone e "Imagem indisponível" no detalhe) e, em `__DEV__`, `console.warn` com o caminho e o erro.
- A falha vale só para aquele caminho: se o caminho mudar, ou ao alternar entre Original e Recorte, a outra imagem tenta carregar normalmente.
- Se os dois componentes ficarem com a mesma lógica, extrair um único componente ou hook em vez de duplicar.

- [ ] Testes que falham: erro ao carregar mostra a indicação no cartão e no detalhe; Recorte com erro não esconde a Original.
- [ ] Implementar; os testes passam.

## Tarefa 3: conferência

- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [ ] `npx jest src/features/history src/features/diagnosis --maxWorkers=2` passa.
- [ ] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.
