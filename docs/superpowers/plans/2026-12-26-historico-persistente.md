# Histórico persistente: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** as análises ficam gravadas no aparelho (dados e fotos), e o Histórico lê, edita e exclui registros reais.

**Abordagem:** `expo-sqlite` guarda os dados, `expo-file-system` guarda as fotos em pasta permanente e um store do SDK liga os dois às telas. A criação de análises pela tela de resultado é da etapa 3; aqui `add` existe e é testado, mas nenhuma tela o chama.

**Spec:** `docs/superpowers/specs/2026-12-26-visao-e-historico-design.md`, etapa 1.

## Restrições globais

- `expo-sqlite` e `expo-file-system` já estão instalados. **Não instalar nada, não mexer em `package.json`, `package-lock.json` nem `app.json`, não commitar, não dar push.**
- Rodar só `npx jest <arquivo ou pasta> --maxWorkers=2`, `npx tsc --noEmit` e `npx expo lint`, um por vez. Sem build nativo nem emulador.
- Expo 58: conferir a API nos tipos de `node_modules/expo-sqlite` e `node_modules/expo-file-system`, ou em `https://docs.expo.dev/versions/v58.0.0/sdk/sqlite.md` e `.../filesystem.md`. Usar `File`, `Directory` e `Paths`; as funções antigas (`copyAsync`...) lançam erro.
- SQL sempre com parâmetros `?`, nunca com valor concatenado.
- Sem `any`, cast forçado ou `ts-ignore` em `src/`. Textos em PT-BR em `data.ts`; JSDoc em inglês.
- Não importar `tempest-react-native-sdk/utils`: carrega `expo-crypto`, que não está instalado.

## Foco da revisão

1. A foto de origem sumir do cache depois de salvar: o registro continua com imagem.
2. Falha no meio de `save`: não sobra foto sem registro nem registro sem foto.
3. Registro antigo ou corrompido no banco: os outros continuam aparecendo.
4. Caminho do app mudar (atualização no iOS): as fotos continuam abrindo, porque o banco guarda só o nome do arquivo.
5. Tocar em excluir ou salvar duas vezes: uma operação só.
6. Exemplos nunca aparecem fora de `__DEV__`.

## Tarefa 1: armazenamento

**Criar em `src/features/history/storage/`:** `database.ts`, `photos.ts`, `historyRepo.ts`, `historyRepo.web.ts`, `index.ts`. **Testes:** `src/features/history/__tests__/historyRepo.test.ts`, com os dublês `jest/fakeSqlite.js` e `jest/fakeFileSystem.js`. **Alterar:** `types.ts`.

**Tipos (`types.ts`):**

```ts
export type BoundingBox = { x: number; y: number; width: number; height: number };
export type Detection = { box: BoundingBox; confidence: number; label: string };

export type AnalysisRecord = {
  id: string;
  createdAt: number;
  updatedAt: number;
  imageOriginalUri: string | null;
  imageCropUri: string | null;
  /** Null on records without a detection, such as the dev samples. */
  detection: Detection | null;
  classification: {
    recommendation: FamachaRecommendation;
    confidence: number;
    rawClass: string;
    famachaScore?: VetScore;
  };
  animalId: string;
  species: Species;
  vetScore: VetScore | null;
  notes: string;
};
export type NewAnalysisRecord = Omit<AnalysisRecord, 'updatedAt'>;
export type AnalysisPatch = Partial<Pick<AnalysisRecord, 'animalId' | 'species' | 'vetScore' | 'notes'>>;
```

**Interfaces:**

```ts
// database.ts
export function getDatabase(): Promise<SQLiteDatabase>; // memoizado; uma falha não fica guardada
// photos.ts
export function importPhoto(sourceUri: string, name: string): Promise<string>; // copia e devolve o nome do arquivo
export function photoUri(fileName: string): string;
export function deletePhoto(fileName: string): void; // arquivo ausente não é erro
// historyRepo.ts e historyRepo.web.ts
export const HistoryRepo: {
  list(): Promise<AnalysisRecord[]>; // mais recente primeiro
  getById(id: string): Promise<AnalysisRecord | null>;
  save(record: NewAnalysisRecord): Promise<AnalysisRecord>; // devolve com as URIs permanentes
  update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null>; // null se não existir
  remove(id: string): Promise<void>;
};
```

**Decisões:**

- Banco `famachapp.db`; versão em `PRAGMA user_version`; `journal_mode = 'wal'`. Tabela `analyses (id TEXT PRIMARY KEY NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, payload TEXT NOT NULL)` e índice em `created_at`. O `payload` é o JSON do registro, com `imageOriginalFile` e `imageCropFile` (nome do arquivo ou `null`) no lugar das URIs.
- Fotos em `new Directory(Paths.document, 'analyses')`, criada quando faltar (`intermediates` e `idempotent`). Nome: `<id>-original.<ext>` e `<id>-crop.<ext>`, com o `id` passado por `encodeURIComponent` e a extensão da origem, ou `jpg`.
- `save`: copia as fotos, depois grava. Se algo falhar, apaga as copiadas e repassa o erro. Já existir `id` igual é erro (`INSERT`, sem `REPLACE`), e nesse caso as fotos do registro existente ficam intactas.
- `remove`: apaga a linha primeiro, depois os arquivos; falha ao apagar arquivo não desfaz a exclusão (só `console.warn` em `__DEV__`).
- `list` pula linha cujo `payload` não é JSON válido, com `console.warn` em `__DEV__`.
- `historyRepo.web.ts`: mesma interface, em memória. O `expo-sqlite` no web exige configuração do Metro, e o web não é alvo do app.

**Passos:**

- [ ] `jest/fakeSqlite.js`: `openDatabaseAsync` sobre `DatabaseSync` do `node:sqlite` (Node 26), com `execAsync`, `runAsync`, `getAllAsync`, `getFirstAsync` e parâmetros como array ou soltos; mais uma função para zerar. `jest/fakeFileSystem.js`: `File`, `Directory` e `Paths` em memória, com a mesma forma usada em `photos.ts`, uma raiz de documentos que o teste pode trocar e um modo de falhar na cópia.
- [ ] Testes que falham, um por item:
  - salva e lê de volta, inclusive depois de reabrir o banco;
  - apagar a foto de origem não afeta o registro;
  - trocar a raiz de documentos muda o começo da URI, e o arquivo é o mesmo;
  - cópia do recorte falha: nenhum registro e nenhum arquivo sobram;
  - `id` repetido: rejeita, e as fotos do primeiro continuam;
  - `list` do mais novo para o mais antigo, e pula linha com `payload` inválido;
  - `update` muda só os campos do patch e o `updatedAt`; `id` inexistente devolve `null`;
  - `remove` apaga linha e arquivos; arquivo já ausente não é erro;
  - `id` com `%`, `/` e `'` funciona;
  - registro sem fotos (`null`) funciona.
- [ ] Implementar e rodar o arquivo: tudo passa.

## Tarefa 2: store e exemplos

**Criar:** `src/features/history/historyStore.ts`, `src/features/history/__tests__/historyStore.test.ts`. **Alterar:** `records.ts` vira `devSamples.ts`, só com `buildDevSampleRecords(): NewAnalysisRecord[]` (os mesmos 8, com `detection: null` e `rawClass` `deworm` ou `not_deworm`). Atualizar `index.ts` e `filters.test.ts`; `getRecords` e `getRecordById` deixam de existir.

```ts
type HistoryState = {
  records: AnalysisRecord[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  load(): Promise<void>;
  add(record: NewAnalysisRecord): Promise<AnalysisRecord>;
  update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null>;
  remove(id: string): Promise<void>;
};
export const useHistoryStore = createStore<HistoryState>(...); // tempest-react-native-sdk/store
```

- [ ] Testes que falham, com o repositório dublado:
  - `load` preenche e vai para `ready`; duas chamadas juntas leem uma vez; em `ready`, não relê;
  - falha vai para `error` sem rejeitar, e um novo `load` funciona;
  - `add` durante um `load` não some quando o `load` termina;
  - `add` mantém a ordem por `createdAt`; `update` e `remove` refletem na lista; falha do repositório rejeita e não altera a lista;
  - em `__DEV__` com banco vazio, grava os 8 exemplos uma vez por abertura do app: excluir todos não os traz de volta; fora de `__DEV__`, a lista fica vazia.
- [ ] Implementar: tudo passa.

## Tarefa 3: telas

**Alterar:** `HistoryScreen`, `AnalysisDetailScreen`, `data.ts` e os dois testes de tela. **Criar:** `components/MetadataForm/` (`index.tsx` e `styles.module.ts`).

- **Histórico:** chama `load` ao montar. `idle`/`loading`: `Spinner` do SDK. `error`: `ErrorState` com título `Não foi possível abrir o histórico` e botão `Tentar novamente`. O resto fica igual.
- **Detalhe:** chama `load` ao montar e acha o registro no store; mostra `Spinner` enquanto carrega, e "Análise não encontrada" só em `ready`.
- **`MetadataForm`** (`{ record, onSave }`, com `key={record.id}`): `Input` do SDK com o rótulo `Identificação do Animal`, máximo de 50 caracteres; acima disso, erro `Máximo de 50 caracteres`. `SpeciesCards` com `onToggle` escolhendo uma espécie. Botão `Salvar alterações`, ativo só com mudança válida e fora de um salvamento em curso. Salva o texto com `trim()`.
- Sucesso: `toast.success('Análise atualizada.')`. Falha: `toast.error('Não foi possível salvar a análise. Tente novamente.')`, mantendo o que foi digitado.
- **Excluir:** ícone de lixeira nas `actions` do `AppBar`, rótulo `Excluir análise`, abre `ConfirmDialog` `variant="danger"` com título `Excluir análise?`, descrição `A análise e as fotos serão apagadas deste aparelho. Não é possível desfazer.` e botões `Excluir` / `Cancelar`. Sucesso: `toast.success('Análise excluída.')` e `router.dismissTo(routes.history)`, sem piscar "Análise não encontrada". Falha: `toast.error('Não foi possível excluir a análise. Tente novamente.')` e continua na tela.
- Envolver o detalhe com `KeyboardAwareScreen` de `tempest-react-native-sdk/layouts`, para o teclado não cobrir o campo.

- [ ] Adaptar os testes de tela para preencher o store, mantendo as asserções atuais (a identificação passa a ser lida no campo e a espécie nos botões), e acrescentar: carregando, erro com nova tentativa, salvar identificação e espécie, limite de 50, falha ao salvar, excluir com confirmação, cancelar, falha ao excluir e toque duplo em cada botão. Ver falhar.
- [ ] Implementar: `npx jest src/features/history --maxWorkers=2` passa.

## Tarefa 4: README e conferência

- [ ] README: árvore de `history` (`storage/`, store), tabela de status ("com dados de exemplo em desenvolvimento, gravados no aparelho; criação pela análise pendente") e `.env.example` na seção de como rodar.
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros.
