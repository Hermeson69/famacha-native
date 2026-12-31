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

- [ ] Testes que falham: cada validação, com o texto exato e os limites (120, 50, peso `"45,5"`, `"-1"`, data futura, pai igual à mãe); troca de propriedade, espécie e sexo; busca sem acento; cada filtro; bloqueios no singular, no plural e com `e mais N`; efeito de excluir um animal; ida e volta registro → rascunho → registro sem perder campos.
- [ ] Implementar; `npx jest src/features/management/rules --maxWorkers=2` passa.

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

- [ ] Testes que falham: troca de cadastro e `?tab=` inválido; busca e filtros mantidos por cadastro; contagem de filtros; cada estado; `Pendente` e motivo da recusa; exclusão bloqueada, confirmada e com erro; ordem da exclusão de um animal com eventos; abrir o formulário com o cadastro e o id certos.
- [ ] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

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

- [ ] Testes que falham: criar e editar cada cadastro; erros após a primeira tentativa; toque duplo grava uma vez; falha mantém o digitado; registro excluído durante a edição; campo que o formulário não mostra é preservado; referência ausente continua escolhida; troca de propriedade limpa rebanho e lote de outra; espécie limpa raça; sugestão de cidade; descarte com e sem alterações; cadastro desconhecido.
- [ ] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 4: README e conferência

- [ ] `README.md`: linha de `/management` descreve os cadastros e diz que a ficha do animal está pendente. Remover o texto `Os cadastros chegam na próxima atualização.` do código.
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [ ] `npx jest src/features/management src/features/history src/features/settings src/core --maxWorkers=2` passa.
- [ ] Resumo final: arquivos alterados, resultado de cada comando, onde o código diferiu do plano e o que não foi verificado.
