# Ficha do animal: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** abrir um animal e ver seus dados, análises ligadas, verminoses, pesagens, ocorrências, vacinações e movimentações, registrando, editando e excluindo cada evento, com ou sem internet; e ligar uma análise ao animal pelo brinco.

**Desenho:** `docs/superpowers/specs/2026-12-31-gestao-e-memoria-design.md` (entrega 4).

**Referência (só leitura):** `/home/hermeson/Projetos/famachapp-pwa/src/features/management` (`utils/`, `components/`, `pages/AnimalDetailPage`, `hooks/useAnimalRemoval.ts`) e `features/animals/utils`. Regras, validações e textos em português são os do PWA, palavra por palavra. **Onde este plano difere do PWA, vale o plano.**

**Como fica:** regras puras em `rules/`; a ficha é uma tela em `/management/animal/<id>` e cada evento tem um formulário próprio em `/management/animal/<id>/<evento>`, sobre `useRecordForm` e `FormShell`, que já existem. A ligação análise–animal é um campo `linkedAnimalId` na análise, só neste aparelho.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`; não fazer commit nem push. Não alterar o PWA nem o SDK.
- Não alterar `src/features/management/{storage,sync,api,stores}`. Se algo ali impedir uma tarefa, pare e explique.
- Expo SDK 58: antes de usar uma API do Expo Router, leia `https://docs.expo.dev/versions/v58.0.0/`. Antes de usar um componente do SDK, leia o tipo instalado.
- Sem build nativo nem emulador; tudo roda no Expo Go.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos arquivos vizinhos (`styles.module.ts`, `useStyles`, ícones `@solar-icons`). Sem `any`, sem `zod`. Textos em `src/features/management/data.ts`.
- Usar `SelectField` (`@/shared/components`), nunca `Select` do SDK.
- Toque de pelo menos 44 px, rótulo de acessibilidade em todo botão só com ícone, estado nunca só pela cor.
- **Visual sóbrio:** nada de etiqueta colorida, bolinha ou caixa de aviso nova; texto simples e ações discretas (`ghost`). As etiquetas de sincronização do `RecordTile` ficam como estão.
- Entre `history`, `diagnosis` e `management`, importar do arquivo (`@/features/history/historyStore`), não do `index`, para não criar ciclo.

## Pontos de atenção

- Animal excluído em outro aparelho com a ficha ou um formulário aberto.
- Falha ao salvar a situação do animal depois de gravar a movimentação: tentar de novo não pode criar outra movimentação.
- Editar uma análise já ligada estando fora da conta: a ligação não pode sumir.
- Duas verminoses para a mesma análise.
- Animal com centenas de eventos.
- Análises antigas, gravadas sem `linkedAnimalId`.

---

### Tarefa 1: regras dos eventos

**Criar** em `src/features/management/rules/`: `eventForms.ts`, `eventLabels.ts`, `eventRows.ts`, `weighing.ts`, `verminoseDraft.ts`, `weightDraft.ts`, `healthDrafts.ts`, `vaccineDraft.ts`, `movementStatus.ts`, `overview.ts`; exportar em `index.ts`. **Testes:** `rules/__tests__/events.test.ts`, `rules/__tests__/overview.test.ts`.

Portar do PWA com os mesmos nomes e assinaturas, reaproveitando o que já existe em `forms.ts`, `labels.ts` e `names.ts` (não duplicar `compactErrors`, `EVENT_NAME_MAX_LENGTH`, `MEDICINE_TYPE_LABELS`, `animalSpeciesName`). `EventRow` (`title`, `subtitle`, `name`, `deleteDetail?`, todos `string`) fica em `eventRows.ts`, com `verminoseRow` junto das outras. `overview.ts` traz `overviewItems`, `visibleItems` e `animalOrigin`. `medicineOptions` vai em `vaccineDraft.ts`. `byDateDesc` vai em `weighing.ts` e é usada em toda ordenação de eventos.

Diferenças do PWA:
- `VerminoseDraft` tem `localAnalysisId: string | null` além de `analysisId`. `verminoseDraftFromAnalysis` preenche `localAnalysisId` com o id da análise e deixa `analysisId: null` (a análise ainda não está no servidor, que recusaria o id). `verminoseFromDraft` grava os dois e, ao editar, preserva `iagroMedicineId`.
- `verminoseOfAnalysis(analysisId, events): VerminoseEventRecord | null` acha pelo `localAnalysisId` ou pelo `analysisId`.
- Seletores que apontam para rebanho, propriedade ou medicamento ausente do aparelho usam `withMissingOption`, como nos cadastros.

- [x] **Teste primeiro.** Casos: portar `eventDrafts.test.ts` e o que couber de `misc.test.ts` do PWA; mais:
  - peso `45,5` → `45.5`; `0`, `-1`, `abc` e vazio dão erro; data de amanhã dá "A data não pode ser no futuro"; doença com 121 e observação com 1001 caracteres dão erro;
  - verminose sem grau e sem OPG dá erro em `opgExam`; OPG `0` sozinho é válido; `1,5` não é;
  - verminose vinda de análise: `eventType: 'FAMACHAPP'`, `analysisId: null`, `localAnalysisId` igual ao da análise, grau = `vetScore`, senão `classification.famachaScore`, senão vazio;
  - trocar uma vacinação de rebanho para individual grava o `animalId` da ficha e zera `herdId` e `propertyId`;
  - `vaccinesCovering` inclui as do rebanho e da propriedade do animal e exclui as de outros;
  - "Peso atual" vazio mostra a última pesagem; com valor próprio, mostra o próprio.
- [x] Implementar. Rodar `npx jest src/features/management/rules --maxWorkers=2`: tudo passa.

### Tarefa 2: ligação da análise com o animal

**Alterar:** `src/features/history/types.ts`, `storage/historyRepo.ts`, `storage/historyRepo.web.ts`, `src/features/management/rules/animalRemoval.ts`, `src/features/management/kinds/animals.tsx`. **Criar:** `rules/animalLink.ts`. **Testes:** `rules/__tests__/animalLink.test.ts`, casos em `history/__tests__/historyRepo.test.ts` e em `ManagementScreen.test.tsx`.

- `AnalysisRecord.linkedAnimalId?: string | null` e o mesmo campo em `AnalysisPatch`. Sem migração do banco: o campo entra no `payload`. `isStoredPayload` aceita ausente, `null` ou texto. `update` só mexe no campo quando ele vem no patch (`null` desliga).
- `rules/animalLink.ts`, puro: portar `earringKey`, `resolveAnimalMatch`, `speciesOfAnimal`, `isSpeciesDivergent` e `animalSummary`, e:

```ts
/** What the user (or the stored record) decided for one ear tag. */
export type LinkChoice = { key: string; animalId: string | null };

export type AnimalLinkView =
  | { kind: 'idle' }
  | { kind: 'linked'; animal: AnimalRecord; divergentSpecies: Species | null }
  | { kind: 'linked-elsewhere' }
  | { kind: 'unlinked'; candidates: AnimalRecord[] }
  | { kind: 'not-found'; earring: string };

export function linkedIdFor(animals: readonly AnimalRecord[], earring: string, choice: LinkChoice | null): string | null;
export function animalLinkView(input: {
  animals: readonly AnimalRecord[]; catalog: readonly SpecieRecord[];
  earring: string; species: Species; choice: LinkChoice | null;
}): AnimalLinkView;
```

  `linkedIdFor`: brinco vazio → `null`; `choice` com a mesma chave → o `animalId` dela; senão, um único animal com o brinco → ele; nenhum ou vários → `null`.
- A exclusão do animal desliga as análises ligadas (`linkedAnimalId: null`) e não as apaga. `AnimalRemovalImpact` ganha `analyses`; a frase da confirmação é a do PWA (`useAnimalRemoval.ts`). `removeRecord` espera `useHistoryStore.getState().load()` e lê as análises da loja nesse momento; a confirmação usa as já carregadas.

- [x] **Teste primeiro:** brinco `ab-12 ` acha `AB-12`; dois animais com o mesmo brinco → `unlinked` com os dois e nenhum id; escolha `null` para o brinco atual não religa sozinha; escolha feita para outro brinco é ignorada; id que não está no aparelho → `linked-elsewhere`; espécie diferente é informada; análise antiga sem o campo abre; `update` sem o campo preserva a ligação; excluir o animal mantém a análise e a desliga.
- [x] Implementar. Rodar `npx jest src/features/management src/features/history --maxWorkers=2`.

### Tarefa 3: formulários dos eventos

**Criar:** `src/features/management/screens/EventFormScreen/`, `components/forms/{Verminose,Weight,Clinical,Vaccine,Movement}FormFields.tsx`, `components/ScoreField/`, rota `src/app/management/animal/[id]/[event].tsx`. **Alterar:** `src/core/constants/routes.ts`, `src/app/_layout.tsx` (rota com `gestureEnabled: false`), `hooks/useRecordForm.ts`, `index.ts`. **Teste:** `__tests__/EventFormScreen.test.tsx`.

- Rotas: `animalSheet(id): Href` → `/management/animal/<id>`; `eventForm(animalId, event, params?: { record?: string; analysis?: string }): Href`. `EventKind = 'verminose' | 'weight' | 'clinical' | 'vaccine' | 'movement'`, validado com `Object.hasOwn`.
- Mesma estrutura de configuração por tipo do `RecordFormScreen`; se a parte comum (carregando, erro, não encontrado, `FormShell`) puder ser extraída sem mudar o comportamento dele, extraia em vez de copiar.
- `useRecordForm` ganha `checkBeforeSave?: () => string | null`; texto devolvido vira `submitError` e nada é gravado. Aqui ele confere, na loja, que o animal ainda existe: "Este animal foi excluído em outro aparelho."
- `?analysis=<id>`: se já houver verminose dessa análise, abre a existente para editar; senão, abre preenchida. Análise inexistente abre o formulário vazio.
- `ScoreField`: `SegmentedControl` de 1 a 5, com erro e ajuda. No grau FAMACHA há a opção "—" (não informado).
- Verminose vinda de análise e peso do PredPeso mostram a origem em uma linha de texto simples.
- Movimentação: chave "Atualizar a situação do animal para …" só aparece com motivo escolhido; ligada em registro novo, desligada ao editar. Grava a movimentação e depois o animal, lido da loja nesse momento, por `animalAfterMovement`. O id da movimentação nova é gerado uma vez por formulário aberto, então repetir após falha regrava a mesma.
- Vacinação: tipo de aplicação em `SegmentedControl`; rebanho ou propriedade só aparecem no tipo correspondente. Sem medicamentos, texto de ajuda do PWA.

- [x] **Teste primeiro:** pesagem nova grava os campos certos; salvar vazio mostra os erros e não grava; toque duplo grava uma vez; editar mantém id e campos do servidor; abrir pela análise que já tem verminose edita a existente; movimentação "Morte" deixa o animal com `DEAD`, com a chave desligada não mexe no animal; falha ao salvar o animal seguida de nova tentativa deixa uma só movimentação; animal excluído durante a edição mostra a mensagem e não grava; `/management/animal/x/toString` mostra "não encontrado".
- [x] Implementar. Rodar `npx jest src/features/management/__tests__ --maxWorkers=2`.

### Tarefa 4: a ficha

**Criar:** `screens/AnimalSheetScreen/`, `components/{AnimalOverview,LinkedAnalyses,EventSection}/`, rota `src/app/management/animal/[id]/index.tsx`. **Alterar:** `ManagementScreen` (tocar em um animal abre a ficha; os outros cadastros continuam no formulário), `_layout.tsx`, `index.ts`. **Teste:** `__tests__/AnimalSheetScreen.test.tsx`.

- `AppBar` com o nome do animal, voltar e dois botões só com ícone: "Editar animal" (formulário que já existe) e "Excluir animal" (`DeleteDialog` + `animalsKind.removeRecord`, depois volta para a lista sem piscar "não encontrado").
- Ordem: dados do animal, análises FAMACHA, verminose, pesagens, ocorrências clínicas, vacinações, movimentação. Título de cada seção com a quantidade; "Adicionar" discreto no cabeçalho.
- Dados: só os campos preenchidos, com "Mostrar todos os campos" / "Mostrar só os campos preenchidos" (`accessibilityState.expanded`).
- `EventSection` genérica usa `RecordTile` e `DeleteDialog` e mostra os 5 mais recentes, com "Ver todas (N)" / "Ver menos". Seção vazia é uma linha de texto (textos do PWA).
- Análise ligada: data, recomendação e grau em texto; tocar abre a análise; ação "Registrar verminose" ou "Ver verminose". A ficha chama `useHistoryStore.load()`; se a leitura falhar, a seção mostra uma linha com "Tentar de novo".
- Sem conta, volta para a Gestão; carregando, erro e animal inexistente como no `RecordFormScreen`.

- [x] **Teste primeiro:** mostra dados e eventos do animal e não os de outro; vacinação do rebanho aparece como "Rebanho inteiro (…)" e, ao excluir, avisa que vale para todos; "Adicionar" e tocar na linha abrem a rota certa; 6 pesagens mostram 5 e "Ver todas (6)"; análise com verminose mostra "Ver verminose"; animal inexistente mostra o aviso; excluir volta para a lista; tocar em um animal na lista abre a ficha e em um lote abre o formulário.
- [x] Implementar. Rodar `npx jest src/features/management/__tests__ --maxWorkers=2`.

### Tarefa 5: ligar pelo brinco na análise

**Criar:** `src/features/management/hooks/useAnimalLink.ts`, `components/AnimalLinkPanel/`. **Alterar:** `history/components/MetadataForm`, `diagnosis/components/AnalysisFlow/PhotoStep.tsx`, `routes.ts`, `RecordFormScreen`. **Testes:** `__tests__/AnimalLinkPanel.test.tsx`, casos em `AnalysisDetailScreen.test.tsx` e no teste existente do `AnalysisFlow`.

- `useAnimalLink({ earring, species, initial })` devolve `{ view, linkedAnimalId, choose(animalId | null) }`. `initial` é `{ key, animalId }` da análise salva (`linkedAnimalId ?? null`), ou `null` em análise nova. Sem conta, ou com os animais ainda não carregados, `view` é `idle` e `linkedAnimalId` só mantém o que já estava gravado para o mesmo brinco.
- `AnimalLinkPanel`, abaixo do brinco, em texto simples:
  - `linked`: "Ligado a <nome>" e o resumo; "Desfazer". Com espécie diferente, a frase do PWA e "Usar <espécie> na análise".
  - `unlinked` com um: "Ligar a <nome>". Com vários: "Mais de um animal tem este brinco. Escolha qual é o desta análise." e a lista tocável.
  - `not-found`: "Nenhum animal com este brinco"; só na análise já salva, "Cadastrar este animal", que abre o formulário de animal com brinco e espécie preenchidos (`recordForm('animals', undefined, { earring, species })`).
  - `linked-elsewhere`: texto do PWA e "Desfazer".
- A ligação só é gravada ao salvar a análise e nunca impede de salvar. Mudar só a ligação habilita o "Salvar" do `MetadataForm`.

- [ ] **Teste primeiro:** análise nova com brinco de um animal grava `linkedAnimalId`; "Desfazer" grava `null`; dois animais com o brinco e nenhuma escolha grava `null` e salva; escolher um grava o id dele; sem conta o painel não aparece e editar a espécie mantém a ligação; trocar o brinco sem conta grava `null`; análise antiga oferece "Ligar a …"; cadastrar pelo painel abre o formulário preenchido.
- [ ] Implementar. Rodar `npx jest src/features/management src/features/history src/features/diagnosis --maxWorkers=2`.

### Tarefa 6: documentação e verificação

- [ ] README: rotas novas e a linha de `/management` sem "ficha do animal pendente".
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros, um de cada vez.
- [ ] Listar no fim: arquivos alterados, o que não foi verificado (aparelho, chamadas reais à API) e qualquer desvio do plano.
