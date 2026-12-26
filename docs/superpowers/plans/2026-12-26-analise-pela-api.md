# Análise da foto pela famacha-api: plano de implementação

> **Substituído em 26/12/2026.** A análise roda no aparelho, sem API nem login: os modelos ONNX executam numa página web oculta (`src/features/diagnosis/vision/`), o que funciona no Expo Go. O fluxo de telas descrito aqui foi mantido.

> Execução: agy implementa, Claude revisa e faz os commits. Marque os passos (`- [x]`) ao concluir.

**Objetivo:** "Usar foto" analisa de verdade: detecção da mucosa, recorte, recomendação, dados do animal e gravação no Histórico, funcionando no Expo Go.

**Abordagem:** por enquanto só módulos incluídos no Expo Go, sem build nativo, ONNX no aparelho ou WebView. A detecção e a classificação rodam em `POST /api/vision/predict`; tamanho, luz, redução e recorte são feitos no aparelho com `tempest-react-native-sdk/imaging` (`expo-image-manipulator`). A análise exige internet e login. `analyzePhoto` é o único ponto de entrada, para a inferência no aparelho poder entrar depois sem mudar as telas.

**Referência (só leitura):** `~/Projetos/famachapp-pwa/src/`: `services/visionPipeline.ts`, `services/vision/` (`remote.ts`, `frame.ts`, `crop.ts`, `recommendation.ts`, `errors.ts`), `core/constants/pipeline.ts`, `features/diagnosis/pages/ResultPage/`, `features/diagnosis/components/StatePanels/`.

## Restrições globais

- `expo-image-manipulator` e o SDK 0.4.0 já estão instalados. **Não instalar nada, não mexer em `package.json`, `package-lock.json` nem `app.json`, não commitar, não dar push.** Não alterar os repositórios do PWA e do SDK.
- Rodar só `npx jest <pasta> --maxWorkers=2`, `npx tsc --noEmit` e `npx expo lint`, um por vez. Sem build nativo nem emulador. **Os testes não fazem rede.**
- Nunca registrar token, foto ou resposta da API em log.
- Sem `any`, `ts-ignore` ou `eslint-disable` em `src/`. Textos em PT-BR em `data.ts`; JSDoc em inglês. Cores e tamanhos por tokens. Nos testes, `jest.requireActual` tipado em vez de `require()`.
- Efeitos podem ser desfeitos e refeitos quando a tela é ocultada: uma flag de "montado" volta a `true` no início do efeito.

## Foco da revisão

1. **Envio da foto:** o `fetch` global do Expo 58 lança `Unsupported FormDataPart` para `{ uri, name, type }`. Não usar `createUploadFormData` do SDK. Anexar `new File(uri)` de `expo-file-system`, que tem `bytes()`.
2. A caixa vem em pixels da foto **reduzida**; recorte e registro usam pixels da **original** já girada (EXIF).
3. Sair da tela ou refazer durante a análise: cancela, e uma resposta atrasada não aparece na foto seguinte.
4. Toque duplo em "Salvar análise": um registro só.
5. Resposta incompleta ou fora do contrato nunca vira recomendação.

## Tarefa 1: pipeline

**Criar em `src/features/diagnosis/vision/`:** `constants.ts`, `errors.ts`, `recommendation.ts`, `predict.ts`, `analyzePhoto.ts`, `index.ts` e `__tests__/`.

```ts
export type PhotoAnalysis = {
  imageOriginalUri: string;
  imageCropUri: string;
  detection: Detection;                              // caixa em pixels da original
  classification: AnalysisRecord['classification'];
};
export function analyzePhoto(uri: string, options?: { signal?: AbortSignal }): Promise<PhotoAnalysis>;
export function decideRecommendation(rawClass: string): { recommendation: FamachaRecommendation; famachaScore?: VetScore };
export type AnalysisErrorCode =
  | 'too-small' | 'too-dark' | 'no-mucosa' | 'offline' | 'signed-out' | 'unreadable' | 'server' | 'unknown';
export class AnalysisError extends Error { readonly code: AnalysisErrorCode }
```

| Regra | Valor |
| --- | --- |
| Lado maior mínimo da foto | 640 px |
| Lado maior enviado | 1280 px, sem ampliar |
| Luminância média mínima (0 a 255) | 70 |
| Confiança mínima da detecção | 0,50 |
| JPEG do envio e do recorte | 0,92 |

- Ordem, uma coisa por vez: tamanho (`readImageInfo`), luz (`measurePhotoLuminance`), redução (`resizeImage`), envio, validação, recorte (`cropImage` na original). `signal` conferido entre as etapas.
- `predict.ts`: `auth.api.post('/api/vision/predict', { body: form, signal, timeout: 60_000 })`, campo `file`. Validar a resposta: `detected`, `box { x1, y1, x2, y2 }`, `detection_confidence`, `label`, `confidence`. `detected: false`, caixa nula, sem área ou confiança abaixo do mínimo: `no-mucosa`. Detectada sem `label` ou `confidence`, ou número fora de 0..1: `server`.
- Ignorar o campo `recommendation` da API, como o PWA: a decisão é de `decideRecommendation`, portada igual (rótulo desconhecido: `vermifugar`).
- Caixa convertida para a original e limitada às bordas, como `scaleBoxToSource`. `detection.label` fica `''`.
- Erros: sem sessão, ou `401` depois da renovação: `signed-out`; rede ou tempo esgotado: `offline`; `429`/`5xx`/resposta inválida: `server`; foto que não abre: `unreadable`. Cancelamento é repassado como `AbortError`, sem virar `AnalysisError`.

- [ ] Testes que falham: tabela de `decideRecommendation` do PWA (`famacha_1` a `famacha_5`, `deworm`, `not_deworm`, desconhecido); cada limite no valor exato e logo abaixo; caixa convertida de 1280 para uma original maior e limitada às bordas; cada erro; cancelamento em cada etapa; **o corpo enviado contém uma instância de `File` no campo `file`**.
- [ ] Implementar: tudo passa.

## Tarefa 2: peças compartilhadas do Histórico

**Criar em `src/features/history/components/`**, extraindo de `AnalysisDetailScreen` e `MetadataForm` sem mudar aparência nem comportamento:

- `AnalysisImageCard` `{ originalUri, cropUri }`: imagem e alternância Original/Recorte.
- `RecommendationCard` `{ classification }`: resultado e confiança.
- `AnimalFields` `{ animalId, onAnimalIdChange, species, onSpeciesChange }`: identificação (máximo de 50 caracteres) e espécie.

Exportar no `index.ts` da feature.

- [ ] Os testes atuais do Histórico continuam passando sem alteração.

## Tarefa 3: tela de resultado

**Alterar:** `ResultScreen`, `data.ts` e o teste. Separar em componentes quando a tela crescer. A prévia continua como está, com "Refazer" e "Usar foto"; confirmar começa a análise. Remover `analysisPending`.

- **Analisando:** a foto atual com indicador e `Analisando a foto...`, anunciado por leitor de tela.
- **Resultado:** título `Resultados da Análise`; imagem, recomendação, `AnimalFields` (espécie inicial `ovino`) e `Salvar análise`, que grava com `useHistoryStore().add` (id de `expo-crypto` `randomUUID`, `createdAt` da análise, `vetScore: null`, `notes: ''`). Identificação é opcional. Falha ao salvar mantém tudo na tela e avisa.
- **Depois de salvar:** toast `Análise salva.` e `router.replace` para `/result/<id>`.
- **Várias fotos:** uma por vez, título `Foto X de N`, `Salvar e ir para próxima` e `Pular esta foto`. Cada foto começa com identificação vazia. Depois da última, vai para o Histórico, ou para o início se nada foi salvo. Falha em uma foto permite pular.
- **Voltar com resultado não salvo:** `ConfirmDialog` `Descartar análise?` / `O resultado desta foto não foi salvo.` / `Descartar` / `Cancelar`, também no botão voltar do Android.
- **Sem sessão:** antes de analisar, `Entre na sua conta para analisar` / `A análise é feita no servidor e precisa de uma conta.` com `Entrar na conta` (`router.push(routes.login)`). Ao voltar com sessão, as fotos continuam lá. Esperar a leitura da sessão gravada antes de decidir.

| Código | Título | Texto |
| --- | --- | --- |
| `too-small` | `Foto muito pequena` | `Fotografe novamente com a câmera do aparelho.` |
| `too-dark` | `Foto muito escura` | `Capture novamente em um ambiente mais iluminado.` |
| `no-mucosa` | `Mucosa não encontrada` | `Aproxime a câmera do olho do animal e mostre a parte interna da pálpebra.` |
| `offline` | `Sem conexão` | `A análise precisa de internet. Verifique sua conexão e tente novamente.` |
| `unreadable` | `Não foi possível abrir a foto` | `Fotografe novamente ou escolha outra imagem.` |
| `server`, `unknown` | `Não foi possível analisar` | `Tente novamente em instantes.` |

`offline`, `server` e `unknown` oferecem `Tentar novamente` com a mesma foto; todos oferecem `Refazer`. `signed-out` mostra o estado sem sessão.

- [ ] Testes que falham, um por comportamento acima e por item do foco da revisão que envolva a tela.
- [ ] Implementar: tudo passa.

## Tarefa 4: README e conferência

- [ ] README: linha do `/result` e da visão atualizadas (análise pela API, precisa de internet e login; no aparelho, pendente) e `vision/` na árvore.
- [ ] `npx tsc --noEmit` e `npx expo lint` sem erros nem avisos.
