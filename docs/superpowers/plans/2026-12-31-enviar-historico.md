# Enviar o Histórico para a conta: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** as análises e as fotos sobem para a conta e as da conta descem para o aparelho, com ou sem internet na hora de salvar.

**Como fica:** a análise vira mais um recurso da sincronização que a Gestão já tem (`createResourceSync`, `flushAll`, `ManagementSync`), entre os animais e as verminoses. Código próprio em `src/features/history/sync/`. As fotos sobem junto com a análise e descem depois, em segundo plano.

**Referência (só leitura):** no PWA `/home/hermeson/Projetos/famachapp-pwa/src/services`: `sync/{historySync,transport,applyRemote}.ts` e `famacha/{mapping,pipelineMapping,analyses}.ts`. **Onde este plano difere do PWA, vale o plano.**

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`, `.gitignore`; não fazer commit nem push. Não alterar o PWA nem o SDK.
- Expo SDK 58: antes de usar `expo-file-system`, leia `https://docs.expo.dev/versions/v58.0.0/sdk/filesystem.md`.
- Sem build nativo nem emulador; tudo roda no Expo Go.
- Máquina modesta: só os testes citados, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos vizinhos. Sem `any`, sem `zod`. Textos em português em `data.ts`.
- Visual sóbrio: texto simples, sem etiqueta colorida, ícone de nuvem ou caixa de aviso nova. Situação de envio só aparece quando exige atenção.
- Entre `history`, `diagnosis` e `management`, importar do arquivo, não do `index`.

## Contrato da API

- `PUT /api/analyses/{id}`: `animal_id`, `linked_animal_id`, `species`, `vet_score`, `notes`, `recommendation`, `confidence`, `detection {box {x,y,width,height}, label, confidence}`, `classification {recommendation, raw_class, confidence, famacha_score}`, `image_original_key`, `image_crop_key`, `metrics`. **Substitui o registro inteiro:** campo omitido vira nulo. `animal_id` e `notes` são texto obrigatoriamente (vazio é `""`; `null` dá `422`).
- `POST /api/analyses/{id}/images`: multipart com `original` e/ou `crop` (JPEG ou PNG); responde `image_original_key` e `image_crop_key` (nulo na parte não enviada). `413` arquivo grande demais, `415` tipo inválido.
- `GET /api/analyses/{id}/images/original|crop`: a foto. `DELETE /api/analyses/{id}`.
- `GET /api/analyses/changes`: igual aos outros recursos. A linha traz também `created_at`, `updated_at`, `is_deleted`.
- `linked_animal_id` de animal que o servidor não conhece dá `404`.

## Pontos de atenção (cada um tem teste na tarefa indicada)

- Quem já tem análises gravadas, sem conta, entra pela primeira vez: nenhuma pode ser apagada; todas sobem. Hoje `ensureOwner` limpa tudo quando não há dono gravado. (Tarefa 4)
- Editar no celular uma análise feita no PWA não pode apagar `metrics` nem as chaves das fotos no servidor. (Tarefa 2)
- A foto falha depois do `PUT` aceito: a próxima rodada reenvia só o que falta. (Tarefa 3)
- O usuário edita a análise enquanto ela está sendo enviada: a edição não se perde. (Tarefas 1 e 3)
- A data da análise é a do aparelho; o servidor devolve a do envio, que não pode substituí-la. (Tarefa 3)

---

### Tarefa 1: gravação com situação de envio

**Alterar:** `history/types.ts`, `history/storage/{historyRepo,historyRepo.web,photos}.ts`. **Testes:** `history/__tests__/historyRepo.test.ts`.

`AnalysisRecord` ganha: `syncStatus: 'pending' | 'synced' | 'failed'`, `syncedAt?: number`, `syncError?: string`, `ownerId: string | null` (conta que gravou), `imageOriginalKey?: string`, `imageCropKey?: string`, `serverMetrics?: unknown` (o `metrics` do servidor, guardado sem interpretar). `NewAnalysisRecord` não exige os campos novos.

- Sem migração do banco: ao ler, `syncStatus` ausente vira `'pending'` e `ownerId` ausente vira `null`. Validar os tipos dos campos novos como os atuais.
- `HistoryRepo` passa a cumprir `RecordRepo<AnalysisRecord>` além de `list/getById/update`: `save` continua só para análise nova (importa as fotos); acrescentar `saveIf`, `removeIf`, `clear` com a mesma semântica de `management/storage/recordRepo.ts`. Onde `RecordRepo.save` for exigido, exponha um adaptador `analysisRecordRepo` cujo `save` grava por cima sem importar fotos.
- `saveIf` nunca muda os nomes dos arquivos de foto: mantém os da linha gravada, ignorando os `image*Uri` recebidos.
- `attachPhoto(id, slot: 'original' | 'crop', fileName): Promise<boolean>` troca só o nome do arquivo, sem mudar `updatedAt`; `false` se a análise não existe mais. Leituras seguidas de escrita (`update`, `saveIf`, `attachPhoto`) entram numa fila única do módulo, para uma não desfazer a outra.
- `update` grava `updatedAt = max(Date.now(), anterior + 1)`, `syncStatus: 'pending'` e limpa `syncError`; preserva `syncedAt`, chaves, `ownerId` e `serverMetrics`.
- `removeIf` e `clear` apagam também as fotos; `clear` apaga a pasta de fotos inteira.
- `adoptUnowned(accountId)`: `ownerId` nulo vira `accountId`. `removeForeign(accountId)`: apaga as análises (e fotos) de outra conta, nunca as de `ownerId` nulo.
- `photos.ts`: `savePhotoBytes(bytes: Uint8Array, name: string): Promise<string>`, que grava num arquivo temporário e só então move; extensão `png` se os bytes começam com `89 50 4E 47`, senão `jpg`.
- A versão web cumpre a mesma interface em memória.

- [x] **Teste primeiro:** linha antiga lida como `pending` e sem dono; `update` marca `pending`, limpa o erro e sempre aumenta `updatedAt`; `saveIf` com `updatedAt` velho devolve `false`; `saveIf` depois de `attachPhoto` mantém a foto; `removeForeign` mantém as sem dono; `clear` apaga linhas e fotos.
- [x] Implementar. `npx jest src/features/history --maxWorkers=2`.

### Tarefa 2: tradução para a API

**Criar:** `history/sync/{wire,mapping,analysisApi}.ts`. **Testes:** `history/sync/__tests__/mapping.test.ts`, `analysisApi.test.ts`.

- `analysisToSchema(record): AnalysisUpsert` manda todos os campos do contrato, com `metrics: record.serverMetrics ?? null` e as chaves gravadas.
- `analysisFromSchema(schema): AnalysisRecord | null`: sem `classification`, monta com `recommendation` e `confidence` (`rawClass: ''`); sem eles, ou com espécie desconhecida, devolve `null`. Fotos nulas, `syncStatus: 'synced'`, `ownerId: schema.user_id`.
- `analysisApi`: `createResourceApi('/api/analyses')` mais `uploadPhotos(id, {original?, crop?}: uris)` com `FormData` e `File` do `expo-file-system`, por `auth.api.upload`; e `downloadPhoto(id, slot): Promise<Uint8Array>` por `auth.api.arrayBuffer`.

- [x] **Teste primeiro:** ida e volta de uma análise completa; `metrics` e chaves recebidos voltam iguais no envio; `vet_score` e `famacha_score` nulos; observação vazia vai como `""`, nunca `null`; linha sem classificação reconstruída ou `null`; envio só da parte `crop` quando só ela falta.
- [x] Implementar. `npx jest src/features/history/sync --maxWorkers=2`.

### Tarefa 3: envio e recebimento

**Alterar:** `management/types.ts` (`ResourceName` ganha `'analyses'`), `management/sync/{resourceSync,resources,rejection}.ts`, `management/rules/verminoseDraft.ts`. **Criar:** `history/sync/{analysisSync,photoDownload}.ts`. **Testes:** `management/sync/__tests__/{resourceSync,resources}.test.ts`, `history/sync/__tests__/{analysisSync,photoDownload}.test.ts`.

`ResourceSyncConfig` ganha três opções; sem elas, nada muda para os outros recursos:
- `assertReady?(record): Promise<void>`: roda antes do `PUT`; se lançar, a entrada fica na fila.
- `afterUpsert?(record): Promise<Partial<T>>`: roda depois do `PUT` aceito. Antes dela, grava `syncedAt` mantendo `pending`; o que ela devolver entra no registro. Se lançar erro passageiro, a entrada continua na fila.
- `fromSchema` pode devolver `null`: a linha é ignorada e a rodada segue.

Análises:
- `assertReady`: análise ligada a um animal deste aparelho que ainda não tem `syncedAt` espera na fila (senão seria recusada de vez com `404`). Verminose com `analysisId` de análise deste aparelho sem `syncedAt` espera do mesmo jeito.
- `afterUpsert`: envia só as fotos sem chave e que existem no aparelho; sem nenhuma, não chama a API. As chaves são gravadas com `saveIf`; se o usuário editou no meio, gravar só as chaves na versão nova, que segue `pending`.
- `413` e `415` no envio da foto são definitivos: `failed` com "A foto não foi aceita pelo servidor.", sem reenviar para sempre.
- `mergeLocal` mantém do aparelho: `createdAt`, fotos e `ownerId`; e as chaves e `serverMetrics` locais quando o servidor manda nulo.
- Ordem: `… animals, analyses, verminoses …`.
- `verminoseDraftFromAnalysis` passa a preencher `analysisId` com o id da análise, além de `localAnalysisId`.
- `downloadMissingPhotos(isCurrent)`: uma foto por vez, das análises com chave e sem arquivo; falha em uma não para as outras; para se a sessão mudou; uma execução por vez. Chama `attachPhoto` e apaga o arquivo se ela devolver `false`.

- [x] **Teste primeiro:** `PUT` antes da foto e registro `synced` com as chaves; foto com erro 503 fica na fila e a rodada seguinte envia só a foto que falta; edição durante o envio continua `pending` e as chaves são guardadas; `413` vira `failed` e sai da fila; animal ainda não enviado segura a análise e depois libera; pull não troca `createdAt` nem apaga a foto local; linha nula é ignorada; exclusão vinda da conta apaga a análise e as fotos; download para ao trocar de conta. Os testes atuais dos outros recursos passam sem alteração, salvo a lista da ordem.
- [x] Implementar. `npx jest src/features/management/sync src/features/history/sync src/features/management/rules --maxWorkers=2`.

### Tarefa 4: conta, loja e gatilhos

**Alterar:** `management/sync/coordinator.ts`, `management/stores/{session,syncStore}.ts`, `history/historyStore.ts`. **Criar:** `history/sync/requestSync.ts`. **Testes:** `coordinator.test.ts`, `session.test.ts`, `syncStore.test.ts`, `historyStore.test.ts`.

- `ensureOwner(accountId)` com dono ausente ou diferente limpa a Gestão como hoje, mas para as análises: limpa fila e marca de leitura, `removeForeign(accountId)`, `adoptUnowned(accountId)`. Com o mesmo dono, só `adoptUnowned`. `requeueAllPending` põe na fila as que faltam.
- `clearManagementData()` ao sair da conta apaga a Gestão, a fila e a marca de leitura; para as análises, limpa só a fila e a marca de leitura, mantendo análises e fotos no aparelho até a API aceitar a data original (troca de conta continua limpando via `removeForeign`).
- `useHistoryStore`: `add` grava `ownerId` da conta aberta (ou `null`); `add`, `update` e `remove` põem na fila, com ou sem conta, e pedem o envio. A fila falhar não pode derrubar o salvar: a análise já está gravada e `requeuePending` a recupera. `reload()` relê do banco e **substitui** a lista (some o que foi excluído em outro aparelho), sem perder o que mudou durante a leitura; `reset()` esvazia.
- `requestSync.ts` guarda uma função registrada por `syncStore`, para `historyStore` não importar `syncStore` (ciclo). Só envia com conta aberta e API configurada.
- `syncStore`: depois de cada rodada recarrega o Histórico se já carregado, e dispara `downloadMissingPhotos` sem segurar a rodada, recarregando ao terminar se baixou algo.
- Excluir uma análise zera `analysisId` e `localAnalysisId` das verminoses que apontam para ela (senão editar a verminose daria `404`).

- [x] **Teste primeiro:** primeira entrada com 3 análises sem conta mantém e enfileira as 3; trocar da conta A para a B apaga as de A e mantém as sem dono; sair apaga tudo, inclusive fotos; `add` sem conta grava e não chama a API; erro na fila não impede o `add`; exclusão recebida some da lista já carregada; excluir análise desliga a verminose.
- [x] Implementar. `npx jest src/features/management src/features/history --maxWorkers=2`.

### Tarefa 5: telas

**Alterar:** `settings/data.ts`, `settings/screens/ProfileScreen`, `history/data.ts`, `HistoryScreen`, `RecordCard`, `AnalysisDetailScreen`. **Testes:** os das telas.

- Sair da conta: "Você será desconectado da sua conta. As análises e os dados da Gestão saem deste aparelho e voltam quando você entrar de novo." Com pendência: "1 alteração ainda não foi enviada e será perdida." / "N alterações ainda não foram enviadas e serão perdidas." A contagem inclui análises, e o botão "Sair" só habilita depois da contagem terminar (ou falhar).
- Histórico sem conta e com análises: uma linha de texto no topo, "As análises estão só neste aparelho.", e o botão `ghost` "Entrar na conta". Com conta, nada.
- Puxar a lista para baixo sincroniza, como na Gestão; sem conta, não aparece.
- `RecordCard`: só quando `failed`, o texto "Não enviada" em `textSecondary`. No detalhe, "Não foi possível enviar esta análise: <motivo>".
- Excluir análise: com conta, "A análise e as fotos serão apagadas deste aparelho e da sua conta. Não é possível desfazer."; sem conta, o texto atual.

- *Decisão:* saída mantém as análises até a API aceitar a data original (`settings/data.ts` avisa "O que for da Gestão será perdido."), e o aviso do Histórico sem conta ficou para depois.
- [x] **Teste primeiro:** os textos de cada caso; "Sair" desabilitado enquanto conta; puxar chama o envio só com conta.
- [x] Implementar. `npx jest src/features/history src/features/settings --maxWorkers=2`.

### Tarefa 6: documentação e verificação

- [x] README: Histórico sincronizado com a conta, `history/sync/` na árvore.
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros, um de cada vez.
- [ ] Listar no fim: arquivos alterados, o que não foi verificado e qualquer desvio do plano.
