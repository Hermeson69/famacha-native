# Base da Gestão: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** guardar no aparelho os dez recursos da Gestão, sincronizá-los com a famacha-api mesmo após ficar sem internet, e mostrar na aba Gestão o que foi baixado. Os cadastros em si vêm na próxima entrega.

**Desenho:** `docs/superpowers/specs/2026-12-31-gestao-e-memoria-design.md` (entrega 2).

**Referência (só leitura):** `/home/hermeson/Projetos/famachapp-pwa/src`, em `types/{animal,management,events}.ts`, `services/famacha/`, `services/sync/`, `store/` e `.claude/rules/management.md`. Portar o comportamento, não copiar o arquivo: o estilo é o deste repositório. **Onde este plano difere do PWA, vale o plano.**

**Como fica:** uma tabela SQLite para todos os recursos; uma fábrica de repositório, uma de sincronização (sobre `createOfflineSync` do SDK) e uma de store, usadas dez vezes; um coordenador que roda os recursos em ordem.

## Restrições globais

- `expo-network` já foi instalado pelo Claude. Não instalar mais nada nem mexer em `package.json`, `package-lock.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não alterar o PWA nem o SDK. Sem build nativo nem emulador; tudo roda no Expo Go.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`. Sem `zod` (não está no projeto): validar à mão, como `historyRepo.ts`.
- Textos em PT-BR, em `src/features/management/data.ts`. Erro técnico não aparece na tela; `console.warn` só em `__DEV__`.
- O Histórico não muda: nenhuma análise é enviada, apagada ou reescrita.
- Nos testes, nenhuma chamada de rede real. Leia os tipos instalados antes de usar cada API do SDK e do Expo.

## Pontos de atenção

- Editar um registro enquanto ele está sendo enviado: a edição nova não pode ser marcada como sincronizada nem sobrescrita.
- App fechado entre gravar e enfileirar: o registro volta para a fila na próxima abertura.
- Sair da conta com sincronização em andamento: nada baixado depois disso é gravado.
- Sessão expira e entra outra conta: os dados da anterior são apagados antes de qualquer envio.
- Registro recusado pelo servidor (`422`/`404`): sai da fila, fica marcado com o motivo e não trava os demais.

## Tarefa 1: banco compartilhado e repositório

**Mover:** `src/features/history/storage/database.ts` para `src/core/database/database.ts`, com `src/core/database/index.ts` exportando `getDatabase`. Ajustar `historyRepo.ts` e `historyRepo.test.ts`.
**Criar:** `src/features/management/types.ts`, `storage/recordRepo.ts`, `storage/recordRepo.web.ts`, `storage/index.ts` e `__tests__/recordRepo.test.ts`.

- `SCHEMA_VERSION = 3`. A versão 3 acrescenta, sem tocar em `analyses`:

```sql
CREATE TABLE IF NOT EXISTS management_records (
  resource TEXT NOT NULL,
  id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (resource, id)
);
```

- Os passos da versão 2 (inclusive apagar as amostras `sample-*`) só rodam em banco com versão menor que 2.
- `types.ts`: os registros do PWA (`AnimalRecord`, `PropertyRecord`, `HerdRecord`, `BatchRecord`, `VerminoseEventRecord`, `MedicineRecord`, `WeightDevelopmentEventRecord`, `ClinicalOccurrenceRecord`, `AnimalMovementRecord`, `VaccineRecord`, `SpecieRecord`, `RaceRecord`), com os mesmos nomes de campo. `Species` e `VetScore` vêm por `import type` de `@/features/history`.
- Diferenças do PWA: `SyncStatus = 'pending' | 'synced' | 'failed'`; `syncedAt` só muda em envio aceito; `VerminoseEventRecord` ganha `localAnalysisId: string | null`, o vínculo com uma análise deste aparelho, que nunca é enviado. `analysisId` guarda só o que veio do servidor.

```ts
export type ResourceName =
  | 'properties' | 'herds' | 'batches' | 'medicines' | 'animals'
  | 'verminoses' | 'weightEvents' | 'clinicalOccurrences' | 'animalMovements' | 'vaccines';

export type RecordRepo<T extends SyncedRecord> = {
  list(): Promise<T[]>;                 // updated_at desc
  getById(id: string): Promise<T | null>;
  save(record: T): Promise<void>;       // insert or replace
  /** Writes only if the stored updatedAt is still `expected` (null: only if absent). */
  saveIf(record: T, expected: number | null): Promise<boolean>;
  remove(id: string): Promise<void>;
  removeIf(id: string, expected: number): Promise<boolean>;
  clear(): Promise<void>;               // this resource only
};
export function createRecordRepo<T extends SyncedRecord>(resource: ResourceName): RecordRepo<T>;
```

- `saveIf` e `removeIf` decidem em um único comando SQL (`WHERE updated_at = ?`, `INSERT OR IGNORE`), pelo `changes` do resultado. Ler antes e gravar depois não serve.
- Linha com JSON inválido, sem `id` texto ou sem `updatedAt` numérico é ignorada, com aviso em `__DEV__`.
- `recordRepo.web.ts`: mesma interface em memória, como `historyRepo.web.ts`.

- [x] Testes que falham (com `jest/fakeSqlite`): banco novo cria as duas tabelas; banco na versão 2 com análises vai para a 3 sem perder nenhuma; recursos com o mesmo `id` não se misturam; ordem de `list`; `saveIf` e `removeIf` com valor certo, valor velho e ausente; `clear` só do próprio recurso; linha corrompida ignorada.
- [x] Implementar; `npx jest src/features/management src/features/history --maxWorkers=2` passa.

## Tarefa 2: API e conversões

**Criar:** em `src/features/management/api/`: `wire.ts` (tipos do servidor), `resources.ts`, `mapping.ts` (dividir por assunto se passar de umas 250 linhas), `catalogs.ts`, `index.ts` e `__tests__/mapping.test.ts`, `__tests__/resources.test.ts`.

```ts
export type ResourceApi<TUpsert, TResponse> = {
  upsert(id: string, payload: TUpsert): Promise<TResponse>;
  remove(id: string): Promise<void>;
  changes(since: string | null, cursor: string | null): Promise<ChangesPage<TResponse>>;
};
```

- Usa `auth.api` de `@/core/auth`, que já renova a sessão no `401`. Caminhos: `/api/{properties,herds,batches,medicines,animals,verminoses,weight-events,clinical-occurrences,animal-movements,vaccines}`, com `/{id}` e `/changes`. O `id` vai com `encodeURIComponent`. `changes` manda `include_deleted=true` e omite `since` e `cursor` nulos.
- Conversões iguais às do PWA: o `PUT` substitui o registro, então todo campo gravável vai sempre, `null` nos vazios; texto em branco vira `null`; UF em maiúsculas; pesos do animal aceitam número ou texto; datas de evento com 10 caracteres; vacina manda só o alvo do seu tipo.
- `verminoseToSchema` manda `analysis_id: record.analysisId`, nunca `localAnalysisId`. Assim, editar aqui um evento criado no PWA não apaga o vínculo dele.
- Data do servidor (`created_at`, `updated_at`) que não puder ser lida lança erro, em vez de gravar `NaN`.
- `catalogs.ts`: `GET /api/species` e `GET /api/races`, com cópia no AsyncStorage (`famachapp.management.species` e `.races`). Sem cópia válida, espécies usam as duas fixas de `core/constants/animals.ts` do PWA, com os mesmos ids; raças ficam vazias. Resposta de espécies vazia não substitui a cópia.

- [x] Testes que falham: ida e volta de cada um dos dez recursos com todos os campos; campos vazios como `null`; vacina com alvo sobrando; peso `"45.5"`; `localAnalysisId` fora do envio; data inválida; caminho, método e parâmetros de `upsert`, `remove` e `changes`; catálogo salvo corrompido.
- [x] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 3: sincronização

**Criar:** em `src/features/management/sync/`: `rejection.ts`, `resourceSync.ts`, `resources.ts` (as dez instâncias), `coordinator.ts`, `index.ts` e `__tests__/resourceSync.test.ts`, `__tests__/coordinator.test.ts`.

```ts
export type ResourceSync<T extends SyncedRecord> = {
  enqueueSave(record: T): Promise<void>;
  enqueueDelete(id: string): Promise<void>;
  requeuePending(): Promise<void>;
  flush(trigger?: SyncTrigger): Promise<SyncRunSummary>;
  pendingCount(): Promise<number>;
  clear(): Promise<void>;               // outbox + watermark
};
export function createResourceSync<T extends SyncedRecord, TUpsert, TResponse extends ManagedResponse>(config: {
  resource: ResourceName;
  api: ResourceApi<TUpsert, TResponse>;
  repo: RecordRepo<T>;
  toSchema(record: T): TUpsert;
  fromSchema(schema: TResponse): T;
  /** Keeps device-only fields when the server row replaces the local one. */
  mergeLocal?(remote: T, local: T): T;
  isCurrent(): boolean;
}): ResourceSync<T>;

// coordinator.ts
export function flushAll(trigger: SyncTrigger): Promise<SyncRunSummary>;
export function pendingCountAll(): Promise<number>;
export function requeueAllPending(): Promise<void>;
export function clearManagementData(): Promise<void>;
export function ensureOwner(accountId: string): Promise<void>;
```

- Fila e marca-d'água do SDK, no armazenamento padrão (AsyncStorage): `databaseName: famachapp.management.<resource>`, `coalesce: true`. A entrada não leva o registro: ele é lido do repositório na hora do envio. Registro que não existe mais: nada a enviar.
- `deliver` guarda o `updatedAt` enviado. Só depois do aceite, `saveIf(..., esse updatedAt)` grava `synced`, `syncedAt` e limpa `syncError`. Se o registro mudou no meio, continua `pending`.
- Recusa definitiva é `isApiError` com status `422` ou `404`: marca `failed` com `campo: mensagem` (ou só a mensagem) em `syncError`, também por `saveIf`, e termina sem lançar, para sair da fila. `DELETE` com `404` é sucesso. Qualquer outra falha é lançada, a entrada fica na fila e o registro **continua `pending`** (no PWA vira `failed`).
- `applyRemote`: exclusão no servidor apaga a linha local; senão a linha do servidor entra, passando por `mergeLocal`. Exceção, para os dois casos: registro local que não está `synced` e tem `updatedAt` maior que o do servidor fica como está. Gravação sempre por `saveIf`/`removeIf` com o `updatedAt` lido; se falhar porque mudou no meio, não insiste.
- Verminose usa `mergeLocal` para manter `localAnalysisId`.
- `requeuePending`: todo registro `pending` sem entrada na fila é enfileirado.
- Ordem de `flushAll`: `properties`, `herds`, `batches`, `medicines`, `animals`, `verminoses`, `weightEvents`, `clinicalOccurrences`, `animalMovements`, `vaccines` (o servidor exige que o registro apontado já exista). Falha em um não segura os seguintes. O resumo soma as contagens; `lastError` é o primeiro erro; `skipped` só se todos foram pulados.
- **Troca de conta:** o coordenador tem um contador de geração. Cada `flushAll` guarda o seu; `isCurrent` compara com o atual. `clearManagementData` aumenta o contador, limpa filas e marcas-d'água, apaga os dez recursos, os catálogos e o dono. Rodada velha não grava, não apaga e não começa outro recurso. `isCurrent` é conferido logo antes de cada escrita. Um `flushAll` novo espera o anterior terminar antes de começar.
- `ensureOwner`: a conta dona fica em `famachapp.management.owner`. Dono diferente ou ausente: `clearManagementData` e grava o novo. Mesmo dono: não mexe em nada.

- [x] Testes que falham, com API simulada:
  - criar, editar e excluir enviam `PUT`, `PUT` e `DELETE`; duas edições sem rede viram um envio só, com a última versão;
  - edição durante o envio: continua `pending`, e a rodada seguinte envia a versão nova;
  - `422` com campo: `failed`, motivo guardado, fila vazia, demais registros enviados; nova edição volta para a fila;
  - erro de rede e `500`: continua `pending` e na fila; `DELETE` com `404` sai da fila;
  - baixar em duas páginas usa o cursor e guarda `server_time`; a rodada seguinte manda `since`;
  - exclusão remota; edição local mais nova preservada; `localAnalysisId` mantido;
  - `requeuePending` recupera o registro sem entrada e não duplica o que já está na fila;
  - `flushAll` na ordem certa, e falha em `herds` não impede `vaccines`;
  - `clearManagementData` no meio de uma página: nenhuma linha dessa rodada aparece depois, e nenhum recurso seguinte é chamado;
  - `ensureOwner` com a mesma conta, com outra e sem dono.
- [x] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 4: stores e disparo da sincronização

**Criar:** em `src/features/management/stores/`: `syncStore.ts`, `recordStore.ts`, `recordStores.ts`, `catalogStore.ts`, `session.ts`, `index.ts`; `src/features/management/components/ManagementSync/index.tsx`; testes `__tests__/recordStore.test.ts`, `__tests__/syncStore.test.ts` e `__tests__/ManagementSync.test.tsx`. **Alterar:** `src/app/_layout.tsx`, montando `<ManagementSync />` ao lado do `Stack`.

- `createRecordStore<T>({ repo, sync, afterSave? })` com `records`, `status: 'idle' | 'loading' | 'ready' | 'error'`, `load()`, `save(record)`, `remove(id)`, `reset()`. Dez stores: `usePropertyStore`, `useHerdStore`, `useBatchStore`, `useMedicineStore`, `useAnimalStore`, `useVerminoseStore`, `useWeightEventStore`, `useClinicalOccurrenceStore`, `useAnimalMovementStore`, `useVaccineStore`.
- `save`: `updatedAt = Math.max(Date.now(), anterior + 1)`, `syncStatus: 'pending'`, sem `syncError`; grava, enfileira, atualiza a lista e pede sincronização sem esperar por ela.
- `remove`: enfileira a exclusão **antes** de apagar a linha, para um fechamento no meio não perder a exclusão.
- Propriedade padrão é exclusiva: salvar uma com `isDefault` desmarca as outras só no aparelho, sem mudar `updatedAt` e sem enfileirar.
- `useSyncStore`: `phase: 'idle' | 'syncing' | 'error'`, `pending`, `lastSyncedAt`, `flush(trigger)`, `refreshPending()`. Pedido durante uma rodada não se perde: ao terminar, roda mais uma vez. Rodada pulada por falta de rede não é erro. `lastSyncedAt` só muda em rodada sem falha e não pulada. Depois de cada rodada, os stores já carregados releem o repositório.
- `session.ts`: `startManagementSession(accountId)` faz, em ordem, `ensureOwner`, carregar os stores, `requeueAllPending`, atualizar catálogos (sem esperar) e `flush('boot')`. `endManagementSession()` chama `clearManagementData` e zera os stores.
- `ManagementSync` não desenha nada. Com sessão lida, `isAuthenticated`, `user` e `isApiConfigured`: `startManagementSession(user.id)`, uma vez por conta. Sincroniza quando a rede volta (`useOnline` do SDK) e quando o app volta ao primeiro plano com mais de 5 minutos desde a última tentativa (`useIsAppActive`). Sem conta, não faz nenhuma chamada. Sessão expirada não apaga dados: a mesma conta, ao voltar, encontra o que faltava enviar.

- [x] Testes que falham: gravação otimista e pedido de sincronização; `updatedAt` sempre cresce; ordem na exclusão; propriedade padrão; pedido durante rodada gera exatamente mais uma; rodada pulada; sem conta não chama a API; troca de conta apaga antes de enviar; volta da rede; primeiro plano antes e depois de 5 minutos.
- [x] Implementar; `npx jest src/features/management --maxWorkers=2` passa.

## Tarefa 5: aba Gestão e saída da conta

**Alterar:** `src/features/management/index.ts`, `screens/ManagementScreen/` (`index.tsx` e `styles.module.ts`), `src/features/settings/screens/ProfileScreen/index.tsx`, `src/features/settings/data.ts` e `__tests__/ProfileScreen.test.tsx`. **Criar:** `src/features/management/data.ts` e `__tests__/ManagementScreen.test.tsx`.

- Sessão ainda não lida do aparelho: não mostrar o convite de login.
- Sem conta: `EmptyState` com título `Entre para usar a Gestão`, texto `Propriedades, rebanhos, lotes, animais e medicamentos ficam ligados à sua conta.` e ação `Entrar na conta`, que abre `/login`. O login já volta para a tela anterior.
- Com conta: cartão com `Propriedades`, `Rebanhos`, `Lotes`, `Animais`, `Medicamentos` e a quantidade de cada; situação (`Sincronizando…`, `Tudo sincronizado`, `1 alteração pendente` / `N alterações pendentes`, `Não foi possível sincronizar. Tente novamente.`); botão `Sincronizar agora`, desabilitado durante a rodada; e a linha `Os cadastros chegam na próxima atualização.` É uma tela provisória: sem lista, busca nem formulário.
- Situação e botão com rótulo de acessibilidade; estado não depende só da cor. Componentes do SDK e tema, como nas outras telas.
- Sair da conta: o diálogo passa a dizer `Você será desconectado da sua conta. Os dados da Gestão saem deste aparelho e voltam quando você entrar de novo. As análises salvas continuam aqui.` Com pendência, acrescentar `1 alteração da Gestão ainda não foi enviada e será perdida.` / `N alterações da Gestão ainda não foram enviadas e serão perdidas.` A contagem é relida ao abrir o diálogo.
- Ao confirmar: `auth.logout()` e depois `endManagementSession()`, mesmo que o logout no servidor falhe. O Histórico não é tocado.

- [x] Testes que falham: os três estados da aba; quantidades; singular e plural; botão durante a rodada; navegação para o login; texto do diálogo com e sem pendência; dados da Gestão apagados ao sair, inclusive com erro no logout; análises preservadas.
- [x] Implementar; `npx jest src/features/management src/features/settings --maxWorkers=2` passa.

## Tarefa 6: README e conferência

- [x] `README.md`: na linha de `/management`, trocar `placeholder` por uma frase sobre a sincronização dos dados e os cadastros que ainda virão; na árvore de pastas, incluir `core/database`, se a pasta `core` estiver descrita ali.
- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [x] `npx jest src/features/management src/features/history src/features/settings src/core --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando, onde o código diferiu do plano e o que não foi verificado.

## Tarefa 7: correções da revisão

Arquivos: `sync/resourceSync.ts`, `sync/coordinator.ts`, `stores/syncStore.ts`, `stores/session.ts`, `stores/recordStore.ts`, `components/ManagementSync/index.tsx`, `data.ts`, `screens/ManagementScreen/index.tsx`, `ProfileScreen/index.tsx` e os testes de cada um. Cada item começa por um teste que falha.

**Conta certa em cada passo**

- [x] O coordenador guarda em memória a conta dona (`activeOwner`), definida por `ensureOwner` ao terminar e zerada no início de `clearManagementData`. Uma rodada só é atual se a geração for a dela **e** `useAuthStore.getState().user?.id` for igual a `activeOwner`. `runFlushAll` confere antes de cada recurso; sem dona definida, não chama a API e devolve `interrupted`.
- [x] Em `resourceSync`, quando a rodada não é mais atual, `deliver` (antes do envio), `pullPage` (antes e depois da chamada) e `applyRemote` **lançam** em vez de retornar. Retornar faz o motor tirar a entrada da fila ou avançar a marca-d'água sem ter gravado. Teste: sessão expira no meio da rodada, a mesma conta volta, e a exclusão que estava na fila é enviada e nenhuma página se perde. Depois de um `PUT` aceito, continuar apenas sem gravar.
- [x] `flushAll` devolve `interrupted` também quando a rodada deixa de ser atual durante o último recurso.
- [x] `clear()` de cada recurso: `clearOutbox()` e só depois `resetWatermark()`, porque o primeiro espera a leitura inicial do armazenamento, que senão poderia trazer a marca antiga de volta.

**Nada se perde nem reaparece**

- [x] `applyRemote` ignora a linha do servidor (atualizada ou excluída) se houver exclusão desse `id` na fila. Teste: `DELETE` falha com `500`, a página traz o registro, e ele não volta ao repositório.
- [x] `useSyncStore.flush`: pedido feito enquanto a rodada conta pendências ou relê os stores também gera mais uma rodada. Conferir `rerunRequested` depois dessas esperas, sem `await` entre a última conferência e a mudança de `phase`.
- [x] `reset()` do `useSyncStore` invalida a rodada em andamento: ela não muda mais `phase`, `pending`, `lastSyncedAt` nem consome pedido da rodada nova.

**Sessão**

- [x] `startManagementSession` e `endManagementSession` rodam uma por vez, na ordem em que foram chamadas. Uma falha não trava a seguinte. O `flush('boot')` fica fora dessa fila, para sair da conta não esperar a rede. Ao trocar de conta, os stores e o `useSyncStore` são zerados antes de carregar.
- [x] `startManagementSession` que falha não gera rejeição sem tratamento, e o `ManagementSync` tenta de novo na volta da rede ou do primeiro plano. O mesmo cuidado vale para os `void` de `refreshPending` em `recordStore`.
- [x] No Perfil, ao confirmar: primeiro `endManagementSession()`, depois `auth.logout()`, mesmo se a primeira falhar. Na ordem atual, um login feito enquanto o servidor não responde ao logout teria os dados novos apagados.

**O que a tela diz**

- [x] `pending` conta registros distintos na fila, não entradas: duas edições do mesmo registro são 1 alteração.
- [x] `useSyncStore` ganha `rejected`, a quantidade de registros `failed` nos dez recursos, relida junto com `pending`. Na aba, sem pendência e com recusados: `1 registro recusado pelo servidor` / `N registros recusados pelo servidor` (variante `danger`). Com os dois, a situação mostra as pendências e, embaixo, os recusados. O aviso ao sair soma `pending` e `rejected`, sem contar duas vezes o mesmo registro.
- [x] Rodada pulada por falta de rede: `phase: 'offline'`. Sem pendência nem recusado, mostrar `Sem conexão. A sincronização continua quando a internet voltar.` em vez de `Tudo sincronizado`; com pendência, mostrar as pendências.

- [x] `npx tsc --noEmit`, `npx expo lint` e `npx jest src/features/management src/features/history src/features/settings src/core --maxWorkers=2` passam, um por vez.
