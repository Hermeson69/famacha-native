# Memória da análise: plano de implementação

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** a análise continua funcionando em aparelhos que não comportam os dois modelos abertos, abre a foto inteira duas vezes em vez de quatro e apaga os próprios temporários.

**Desenho:** `docs/superpowers/specs/2026-12-31-gestao-e-memoria-design.md` (entrega 1).

**Como fica:** um módulo sem ONNX (`modelSessions.ts`) decide quais modelos ficam abertos; `pageRuntime.ts` só abre e usa os modelos. No app, `preparePhoto.ts` substitui `imageSize.ts` e entrega tamanho e foto reduzida em uma única abertura.

## Restrições globais

- Não instalar pacotes nem mexer em `package.json`, `package-lock.json`, `app.json`, `metro.config.js`; não fazer commit nem push.
- Não alterar o PWA nem o SDK. Sem build nativo nem emulador.
- Máquina modesta: só os testes citados aqui, com `--maxWorkers=2`, um comando por vez.
- Código e comentários em inglês, no estilo dos arquivos vizinhos. Sem `any`. Nada técnico na tela; os textos atuais não mudam.
- `onnxruntime-web` continua em 1.18, uma thread e sem proxy. Limiares de `constants.ts` não mudam.
- Leia os tipos instalados antes de usar cada API.

## Pontos de atenção

- Falta de memória durante a inferência, e não só ao abrir o modelo: recupera do mesmo jeito.
- Falha que não é de memória: não tenta de novo; a mensagem chega com o nome do modelo.
- Segunda foto do lote em aparelho limitado: reabre o detector e funciona.
- Foto recusada (escura, sem mucosa, erro): os temporários também são apagados.
- Sair da tela com a análise em andamento: o recorte que chega depois é apagado.

## Tarefa 1: um modelo por vez quando faltar memória

**Criar:** `src/features/diagnosis/vision/modelSessions.ts` e `__tests__/modelSessions.test.ts`. **Alterar:** `pageRuntime.ts`, `VisionPage.tsx`, `constants.ts`.

**Interfaces** (`modelSessions.ts`, sem importar o ONNX):

```ts
export type ModelName = 'detect' | 'classify';
export type SessionOptions = {
  graphOptimizationLevel?: 'basic';
  enableCpuMemArena?: false;
  enableMemPattern?: false;
};
export type ModelSessions<T> = {
  preload(): Promise<void>;
  run<R>(name: ModelName, work: (model: T) => Promise<R>): Promise<R>;
};
export function isAllocationFailure(error: unknown): boolean;
export function createModelSessions<T>(config: {
  open: (name: ModelName, options: SessionOptions) => Promise<T>;
  release: (model: T) => Promise<void>;
  lowMemory: boolean;
}): ModelSessions<T>;
```

- `isAllocationFailure`: `/bad_alloc|failed to allocate|out of memory|enlarge memory|\bOOM\b/i` sobre a mensagem.
- Estado "limitado" começa em `lowMemory`, passa a verdadeiro na primeira falha de memória e não volta.
- `run`: usa o modelo aberto ou abre. Limitado: fecha o outro antes de abrir e abre com as três opções econômicas (`basic`, `false`, `false`). Fora disso, abre com `{}`.
- Falha de memória ao abrir ou ao usar: marca limitado, fecha todos e tenta tudo mais uma vez, só uma. Outra falha, ou a segunda, é lançada como `Error` com `[detect] ` ou `[classify] ` antes da mensagem original e a original em `cause`.
- Uma abertura que falhou não fica guardada. Erro ao fechar um modelo é ignorado.
- `preload`: abre o detector (com a mesma recuperação) e, se não estiver limitado, o classificador. Se o classificador falhar por memória, marca limitado, mantém o detector aberto e termina sem erro; outra falha é lançada.
- As chamadas já chegam uma por vez (`useVisionEngine` aceita um trabalho por vez, e só depois do `onReady`). Não criar fila; dizer isso no comentário.

**Em `pageRuntime.ts`:** `loadModels(read)` passa a devolver `ModelSessions<Model>` já com o `preload` feito. `open` lê o arquivo com `readFile` a cada abertura, porque o conteúdo não fica guardado. `release` chama `session.release()`. `lowMemory` é `navigator.deviceMemory` numérico e `<= LOW_MEMORY_DEVICE_GB`; nova constante `LOW_MEMORY_DEVICE_GB = 4` em `constants.ts`, como no PWA. Sem o valor, `false`. A URL do motor é liberada em `finally`. `detect` e `classify` recebem as sessões e usam `run`; os pixels são preparados fora dele, para a nova tentativa não decodificar a imagem outra vez. Decodificação, limiares e resultado não mudam. `VisionPage.tsx` só acompanha o tipo.

- [x] Testes que falham, com `open` e `release` simulados:
  - normal: `preload` abre `detect` e depois `classify`, com `{}`; `run` não reabre nem fecha;
  - `lowMemory: true`: `preload` abre só `detect`, com as opções econômicas; `run('classify')` fecha `detect` antes de abrir; um `run('detect')` seguinte fecha `classify` e reabre `detect`;
  - `classify` falha com `std::bad_alloc` no `preload`: termina sem erro, `detect` continua aberto e `run('classify')` funciona depois;
  - `work` falha com `failed to allocate a buffer` com os dois abertos: fecha os dois, reabre só o pedido com as opções econômicas e devolve o resultado;
  - duas falhas de memória seguidas: lança `[detect] …` com `cause`, com exatamente duas aberturas; a chamada seguinte tenta de novo;
  - falha comum (`invalid model`): uma abertura só, erro com o nome do modelo;
  - erro no `release` não impede a próxima abertura;
  - `isAllocationFailure`: verdadeiro para as mensagens acima, falso para `boom` e `zoom`.
- [x] Rodar `npx jest src/features/diagnosis/vision/__tests__/modelSessions.test.ts --maxWorkers=2`: falha porque o módulo não existe.
- [x] Implementar; o mesmo comando passa.

## Tarefa 2: abrir a foto menos vezes

**Criar:** `src/features/diagnosis/vision/preparePhoto.ts` e `__tests__/preparePhoto.test.ts`. **Alterar:** `analyzePhoto.ts` e `__tests__/analyzePhoto.test.ts`. **Remover:** `imageSize.ts` e `__tests__/imageSize.test.ts` (só `analyzePhoto` os usa).

```ts
export type PreparedPhoto = {
  source: { width: number; height: number };
  /** Null when the size is not readable. */
  frame: { uri: string; base64: string; width: number; height: number } | null;
};
export async function preparePhoto(uri: string): Promise<PreparedPhoto>;
```

- Abre a foto uma vez com `ImageManipulator`, lê o tamanho e, da mesma imagem já aberta, gera o JPEG com o maior lado em `DETECT_MAX_SIDE`, qualidade `JPEG_QUALITY` e `base64: true`. Nunca amplia. Usa `layoutResize` do SDK (`contain`, sem ampliar), para as dimensões ficarem iguais às de hoje.
- Largura ou altura não finita ou `<= 0`: `frame` nulo, sem gerar JPEG.
- Imagens e contextos nativos são liberados sempre, inclusive em erro.
- `analyzePhoto`: mesma ordem de recusas (`unreadable`, `too-small`, `too-dark`). A luminância passa a ser medida em `frame.uri`, como no PWA. O recorte continua saindo da foto original, com `cropImage` e `resizeImage` como hoje.

- [x] Testes que falham em `preparePhoto.test.ts`: foto 4000×3000 vira 1280×960 com uma única abertura da URI; foto 640×480 não é ampliada; tamanho zero devolve `frame` nulo; tudo é liberado no sucesso, na falha ao abrir e na falha ao salvar.
- [x] Ajustar `analyzePhoto.test.ts` ao novo módulo, sem perder nenhum caso atual, e conferir que a luminância recebe a URI da foto reduzida.
- [x] Implementar; `npx jest src/features/diagnosis/vision --maxWorkers=2` passa.

## Tarefa 3: apagar os temporários

**Criar:** `src/features/diagnosis/vision/temporaryImage.ts` e `__tests__/temporaryImage.test.ts`. **Alterar:** `analyzePhoto.ts`, `vision/index.ts`, `components/AnalysisFlow/PhotoStep.tsx`, `__tests__/analyzePhoto.test.ts` e `__tests__/ResultScreen.test.tsx`.

```ts
/** Deletes an image the manipulator wrote to its cache folder. Never throws. */
export function discardTemporaryImage(uri: string): void;
```

- Só apaga URI `file://` com `/ImageManipulator/` no caminho: a foto original e as fotos salvas do Histórico nunca podem ser apagadas por aqui. Arquivo que não existe é ignorado; erro vira `console.warn` só em `__DEV__`.
- `analyzePhoto` apaga, em `finally`, a foto reduzida e o recorte em tamanho cheio. Se a classificação falhar, apaga também o recorte final. No sucesso o recorte final fica, porque a tela mostra e o Histórico copia.
- `PhotoStep` apaga o recorte final quando ele sai de uso (salvo, pulado, descartado ou nova tentativa), pela limpeza de um `useEffect` ligado à URI do recorte. Se `savingRef.current` for verdadeiro nessa hora, não apaga: a cópia para o Histórico está em andamento. Análise que termina depois de a tela sair: apaga o recorte que chegou.
- O PNG pequeno da medição de luz fica no cache: o SDK não devolve o caminho dele. Não contornar.

- [x] Testes que falham: `discardTemporaryImage` apaga só o que está em `/ImageManipulator/` e ignora arquivo ausente e erro ao apagar; `analyzePhoto` apaga foto reduzida e recorte cheio no sucesso, sem mucosa, foto escura e erro do motor, e nunca a foto original; na tela, o recorte é apagado depois de salvar e ao descartar, e não antes de `add` terminar.
- [x] Implementar; `npx jest src/features/diagnosis --maxWorkers=2` passa.

## Tarefa 4: conferência

- [x] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
- [x] `npx jest src/features/diagnosis src/features/history --maxWorkers=2` passa.
- [x] Resumo final: arquivos alterados, resultado de cada comando e o que não foi verificado.

## Tarefa 5: não encolher foto pequena (revisão do Claude)

**Alterar:** `src/features/diagnosis/vision/preparePhoto.ts` e `__tests__/preparePhoto.test.ts`.

O `layoutResize` do SDK encolhe à toa a foto não quadrada com o lado menor abaixo de 1280 px: 640×480 vira 480×360, e 320×240 chega ao detector com 240×180. O SDK não será alterado agora.

- Não usar `layoutResize`. Escala: `Math.min(1, DETECT_MAX_SIDE / Math.max(largura, altura))`, com cada lado arredondado e no mínimo 1.
- [x] Corrigir o teste para falhar primeiro: 640×480 fica 640×480; 320×240 fica 320×240; 1600×1200 vira 1280×960; 3000×4000 vira 960×1280; 4000×3000 continua 1280×960.
- [x] Implementar; `npx jest src/features/diagnosis --maxWorkers=2`, `npx tsc --noEmit` e `npx expo lint` passam.
