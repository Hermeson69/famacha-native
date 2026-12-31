# Cadastros da Gestão: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** listar, buscar, filtrar, criar, editar e excluir animais, lotes, rebanhos, propriedades e medicamentos na aba Gestão, com ou sem internet.

**Desenho:** `docs/superpowers/specs/2026-12-31-gestao-e-memoria-design.md` (entrega 3).

**Referência (só leitura):** `/home/hermeson/Projetos/famachapp-pwa/src/features/management` (`utils/`, `hooks/`, `components/`) e `features/animals/utils`. Regras, textos e rótulos em português são os do PWA, palavra por palavra. A interface é a deste app: telas nativas, não modais da web. **Onde este plano difere do PWA, vale o plano.**

**Como fica:** regras puras em `src/features/management/rules/`, sem React; a aba vira uma lista com seletor de cadastro; cada formulário é uma tela própria no `Stack`. Gravação e sincronização já existem (`stores/`) e não mudam.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`; não fazer commit nem push. Não alterar o PWA nem o SDK.
- Não alterar `storage/`, `sync/`, `api/` nem `stores/`. Se algo ali impedir uma tarefa, pare e explique.
- Expo SDK 58: antes de usar uma API do Expo Router, leia `https://docs.expo.dev/versions/v58.0.0/`. Antes de usar um componente do SDK, leia o tipo instalado.
- Sem build nativo nem emulador; tudo roda no Expo Go.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos arquivos vizinhos (`styles.module.ts`, `useStyles`, ícones `@solar-icons`). Sem `any`, sem `zod`.
- Textos em `src/features/management/data.ts`. Erro técnico não aparece na tela.
- Toque de pelo menos 44 px, rótulo de acessibilidade em todo botão só com ícone, estado nunca só pela cor.

## Pontos de atenção

- Registro editado aqui enquanto a sincronização traz uma versão nova, ou o apaga.
- Campo que aponta para um registro que não está no aparelho: não pode sumir em silêncio ao salvar.
- Sair do formulário com alterações, pelo botão, pelo gesto ou pelo botão voltar do Android.
- Toque duplo em salvar não cria dois registros.
- Listas com centenas de animais continuam fluidas.

## Tarefa 1: regras

**Criar** em `src/features/management/rules/`: `forms.ts`, `labels.ts`, `names.ts`, `filters.ts`, `dependents.ts`, `placement.ts`, `propertyDraft.ts`, `herdDraft.ts`, `batchDraft.ts`, `medicineDraft.ts`, `animalDraft.ts`, `animalRemoval.ts`, `syncErrors.ts`, `index.ts` e os testes em `rules/__tests__/`.

- Portar dos arquivos de mesmo papel do PWA, com o mesmo comportamento: `validateProperty`, `validateNamed`, `validateMedicine`, `validateAnimal`; `*DraftOf` e `*FromDraft`; `fitsProperty`, `changeProperty`, `changeGroup`, `groupsFor`, `racesFor`, `changeIdentity`; `filterProperties`, `filterHerds`, `filterBatches`, `filterAnimals`, `filterMedicines`, `activeFilterCount`; `propertyDependents`, `groupDependents`, `blockedReason`, `medicineBlockedReason`; `syncErrorLabel`; `animalLabel`, `animalSpeciesName`, `normalizeEarring`; os rótulos de `labels.ts` e `MEDICINE_TYPE_LABELS`.
- UF e cidades: `tempest-react-native-sdk/br` (`listStates`, `isValidUf`, `citiesByUf`).
- Id de registro novo: `randomUUID` de `expo-crypto`.
- `fold` remove acentos com `/[\u0300-\u036f]/g`, sem `\p{...}`, que depende da versão do Hermes.
- `animalRemovalImpact` cobre verminoses, pesagens, ocorrências, movimentações e vacinações individuais. Não há análises: aqui elas não têm vínculo com o animal. O texto é o de `animalRemovalDetail`, sem a parte das análises.
- `withMissingOption(options, value)`: se `value` não está vazio nem nas opções, acrescenta `{ value, label: 'Não encontrado neste aparelho' }`. Vale para propriedade, rebanho, lote, espécie, raça, pai e mãe.

- [x] Testes que falham: cada validação, com o texto exato e os limites (120, 50, peso `"45,5"`, `"-1"`, data futura, pai igual à mãe); troca de propriedade, espécie e sexo; busca sem acento; cada filtro; bloqueios no singular, no plural e com `e mais N`; efeito de excluir um animal; ida e volta registro → rascunho → registro sem perder campos.
- [x] Implementar; `npx jest src/features/management/rules --maxWorkers=2` passa.

## Tarefa 2: lista

**Criar** em `src/features/management/components/`: `KindTabs`, `ListToolbar`, `FilterSheet`, `RecordTile`, `SyncStatusBar`, `DeleteDialog`; `src/features/management/kinds/` com um arquivo por cadastro. **Alterar:** `screens/ManagementScreen/`, `data.ts` e `__tests__/ManagementScreen.test.tsx`.

- Cadastros em ordem: `Animais`, `Lotes`, `Rebanhos`, `Propriedades`, `Medicamentos`. O escolhido fica em `?tab=` da rota, com `Animais` para valor ausente ou desconhecido. Seletor horizontal com `accessibilityRole="tab"`; o escolhido fica sempre visível.
- `kinds/<cadastro>.ts(x)` descreve o que muda entre eles: textos, ícone, título e subtítulo da linha, filtros, bloqueio ou efeito da exclusão. A tela é uma só e não tem um `if` por cadastro.
- Busca e filtros de cada cadastro são mantidos ao trocar de cadastro. Os filtros abrem em `BottomSheet`, com `useDraftFilters`, `Limpar` e `Aplicar`, como no Histórico; o botão mostra quantos estão ativos.
- `FlatList` com linha memorizada. Tocar na linha abre o formulário; um botão ao lado exclui. A ficha do animal vem na próxima entrega.
- Linha: título e subtítulo do PWA; `Pendente` quando `pending`; `Não sincronizado` quando `failed`, com o motivo de `syncErrorLabel` escrito embaixo. Motivo desconhecido, que viria em inglês, aparece como `O servidor recusou este cadastro. Revise os dados e salve de novo.`
- Botão flutuante com o texto do PWA (`Novo animal`, `Novo lote`...). Ele não cobre a última linha.
- `SyncStatusBar` substitui o cartão provisório: a mesma situação de hoje, em uma linha, com o botão `Sincronizar agora`. Puxar a lista também sincroniza. As quantidades passam para o seletor.
- Estados: carregando; erro ao ler, com `Tentar de novo`; vazio com o texto do PWA; `Nada encontrado` com busca ou filtro; e, com a lista vazia durante a primeira sincronização (`lastSyncedAt` nulo e `phase` `syncing`), `Baixando seus cadastros…`.
- Excluir: com bloqueio, o diálogo só explica e tem `Entendi`. Sem bloqueio, confirma e exclui. O bloqueio é recalculado com os dados do momento, também ao confirmar. Se falhar, o diálogo fica aberto e mostra `Não foi possível excluir. Tente novamente.`
- Excluir um animal apaga antes os eventos dele, um a um, e por último o animal.
- Convite de login e demais estados sem conta não mudam.

- [x] Testes que falham: troca de cadastro e `?tab=` inválido; busca e filtros mantidos por cadastro; contagem de filtros; cada estado; `Pendente` e motivo da recusa; exclusão bloqueada, confirmada e com erro; ordem da exclusão de um animal com eventos; abrir o formulário com o cadastro e o id certos.
- [x] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 3: formulários

**Criar:** `src/app/management/[kind].tsx`; `src/features/management/screens/RecordFormScreen/`; `components/FormShell`, `components/CityField`, um componente de campos por cadastro em `components/forms/` (o do animal dividido em `IdentityFields`, `PlacementFields`, `LifeFields`); `hooks/useRecordForm.ts`; `__tests__/RecordFormScreen.test.tsx`. **Alterar:** `src/app/_layout.tsx` (a rota entra no grupo protegido, como `result`), `src/core/constants/routes.ts`, `management/index.ts`.

- Rota `/management/<cadastro>?id=<id>`; sem `id`, é um cadastro novo. `recordForm(kind, id?)` em `routes.ts` monta o caminho com `encodeURIComponent`. Conferir na documentação que ela convive com a aba `/management`. Cadastro desconhecido: tela de não encontrado. Sem conta: volta para a Gestão.
- Campos, rótulos, exemplos e obrigatórios iguais aos do PWA. Erros só depois da primeira tentativa de salvar; ao tentar com erro, a tela rola até o primeiro campo com problema.
- `Select` nas listas fixas e `Combobox`, que tem busca, em propriedade, rebanho, lote, raça, pai e mãe, sempre com a opção vazia do PWA e com `withMissingOption`.
- Cidade: texto livre com até 5 sugestões da UF escolhida, sem diferenciar acentos.
- Teclado certo em cada campo: `decimal-pad` nos pesos, `number-pad` na carência. O campo focado não fica atrás do teclado (`KeyboardAwareScreen`).
- Salvar: botão bloqueado durante a gravação e protegido contra toque duplo por `ref`. Com sucesso, volta para a lista. Com falha, fica na tela com `Não foi possível salvar. Tente novamente.` e nada digitado se perde.
- A base da edição é o registro **atual** do store na hora de salvar, não o que foi lido ao abrir, para manter o que a sincronização trouxe em campos que o formulário não mostra. Se ele não existe mais: `Este cadastro foi excluído em outro aparelho.`, sem salvar.
- Sair com alterações pergunta `Descartar alterações?` (`Descartar` / `Continuar editando`), no botão da barra, no gesto e no voltar do Android, com o mesmo recurso que a `ResultScreen` usa. Sem alterações, sai direto. Salvar não pergunta.
- Trocar de conta ou sair com o formulário aberto não grava nada na conta nova.

- [x] Testes que falham: criar e editar cada cadastro; erros após a primeira tentativa; toque duplo grava uma vez; falha mantém o digitado; registro excluído durante a edição; campo que o formulário não mostra é preservado; referência ausente continua escolhida; troca de propriedade limpa rebanho e lote de outra; espécie limpa raça; sugestão de cidade; descarte com e sem alterações; cadastro desconhecido.
- [x] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 4: README e conferência

- [x] `README.md`: linha de `/management` descreve os cadastros e diz que a ficha do animal está pendente. Remover o texto `Os cadastros chegam na próxima atualização.` do código.
- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [x] `npx jest src/features/management src/features/history src/features/settings src/core --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando, onde o código diferiu do plano e o que não foi verificado.

## Tarefa 5: ajustes da revisão

Fazer depois da tarefa 4. Continuam valendo as restrições globais: não mexer em `node_modules`, `storage/`, `sync/`, `api/`, `stores/` nem nos arquivos de pacotes.

1. **Texto do `Select` fora do centro.** O campo do SDK tem `minHeight: 46` com `flexWrap: 'wrap'`, e a linha fica presa no topo. Criar `src/shared/components/SelectField/index.tsx`, que repassa todas as props ao `Select` do SDK e aplica `style={[{ alignContent: 'center' }, style]}` (estilo em `StyleSheet`, com comentário curto do motivo). Trocar todos os usos de `Select` em `src/features/management` e na `ProfileScreen`. O `Combobox` não repassa estilo ao campo: não contornar.
2. **Raça apagada ao trocar o sexo.** Em `changeIdentity`, só reavaliar a raça quando `changes.specieId` existe e é diferente da espécie atual. Trocar só o sexo mantém a raça, mesmo com a lista de raças vazia.
3. **Leitor de tela na linha da lista.** O rótulo do `RecordTile` junta título, subtítulo, `Pendente` ou `Não sincronizado` e o motivo traduzido, separados por `. `, sem partes vazias.
4. **Indicador de puxar a lista.** `refreshing` só fica ligado na sincronização iniciada pelo gesto, até o `flush('manual')` terminar, com ou sem erro. A sincronização automática não o mostra.
5. **Tipo de cadastro inválido.** `kindOf` e `isManagementKind` usam `Object.hasOwn` ou equivalente no lugar de `in`: `toString` e `constructor` não são cadastros. Uma só função de verificação, em `kinds/`.
6. **Código repetido ou sem uso.** Remover `getStatus` de `KindSpec`. `useAuthHydrated` e a montagem do `ManagementDataSnapshot` existem nas duas telas: mover para `hooks/useAuthHydrated.ts` e `hooks/useManagementData.ts` (com a leitura do momento, `readManagementData()`), e usar nas duas.

- [x] Testes que falham: `alignContent: 'center'` no campo do `SelectField`, mantendo o estilo recebido; troca de sexo sem raças carregadas mantém a raça; rótulo da linha pendente e da recusada; `refreshing` desligado na sincronização automática e ligado só durante a do gesto; `?tab=toString` abre Animais e `/management/toString` mostra não encontrado; bloqueio que só existe no store na hora de confirmar impede a exclusão (chamar `onConfirm` antes de a tela redesenhar).
- [x] Implementar; `npx tsc --noEmit`, `npx expo lint` e `npx jest src/features/management src/features/settings src/shared --maxWorkers=2` passam.

## Tarefa 6: pedidos visuais do usuário

Mesmas restrições. Só `ManagementScreen/styles.module.ts`, `SyncStatusBar/`, `data.ts` e o teste da tela.

1. **Botão de novo cadastro mais baixo.** A barra de abas do SDK fica no fluxo da tela, não por cima: `BOTTOM_TAB_INSET` sobra. Em `ManagementScreen/styles.module.ts`, `fab.bottom` passa a `theme.spacing.md` e `listContent.paddingBottom` a `88` (altura 56 do botão mais folga, para o último item não ficar atrás dele). `stateWrap` e `emptyContent` também deixam de somar `BOTTOM_TAB_INSET`. Não mexer na constante nem nas outras telas.
2. **Situação da sincronização sem cara de etiqueta.** `statusSynced` passa a `Salvo na sua conta`. Na `SyncStatusBar`, trocar os `Badge` com ponto por `ThemedText` simples (`FONT_SIZES.textSmall`), sem fundo, borda, ponto ou ícone: cor secundária para salvo e sincronizando, cor de aviso para pendente e sem conexão, cor de perigo para erro e recusado, com os tokens do tema. Manter textos dos outros estados, rótulo de acessibilidade, `accessibilityLiveRegion` e o botão `Sincronizar agora`.

- [x] Ajustar o teste da situação para `Salvo na sua conta` e ver falhar; implementar.
- [x] `npx tsc --noEmit`, `npx expo lint` e `npx jest src/features/management --maxWorkers=2` passam.

## Tarefa 7: sincronização sem faixa

Pedido do usuário: a faixa de situação e o botão `Sincronizar agora` poluem a tela. Mesmas restrições das tarefas anteriores.

- **Remover** `components/SyncStatusBar` e a faixa com borda.
- **Criar `components/SyncButton`**, em `actions` da `AppBar` da Gestão, só com conta conectada: `Button` `ghost`, `sm`, `iconOnly`, como os da `HistoryScreen`, com o ícone linear de atualizar do Solar (tamanho 20, `theme.colors.text`), área de toque de 44 e `accessibilityLabel` `Sincronizar`. Chama `flush('manual')`. Em `syncing`, usa o `loading` do próprio botão e fica desabilitado, sem texto na tela.
- **Criar `components/SyncNotice`**, entre a barra e as abas. Em `idle` sem pendência nem recusa e em `syncing`, não ocupa espaço nenhum. Nos outros casos, uma linha de texto simples (`FONT_SIZES.textSmall`, `paddingHorizontal: 16`), sem borda, fundo, ícone ou botão. Só o aviso mais importante, nesta ordem:
  1. erro: `Não deu para sincronizar. Tente de novo.` (perigo)
  2. recusado: `1 cadastro precisa de correção` / `N cadastros precisam de correção` (perigo)
  3. sem conexão: `Sem internet. O que você fizer fica salvo no aparelho.` (secundária)
  4. pendente: `1 alteração ainda não enviada` / `N alterações ainda não enviadas` (secundária)
- O contêiner do `SyncNotice` fica sempre montado, sem altura quando vazio, com `accessibilityLiveRegion="polite"`, para o leitor de tela anunciar quando o aviso aparece.
- `data.ts`: trocar os textos `status*` e `syncNowLabel` por esses e apagar os que ficarem sem uso, inclusive `Salvo na sua conta` e `Sincronizando…`.
- Puxar a lista para sincronizar continua igual.

- [x] Testes que falham: tudo em dia não mostra texto nenhum; cada aviso e a ordem entre eles; botão chama `flush('manual')` e fica desabilitado em `syncing`; sem conta não há botão.
- [x] Implementar; `npx tsc --noEmit`, `npx expo lint` e `npx jest src/features/management --maxWorkers=2` passam.
