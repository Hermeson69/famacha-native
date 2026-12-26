# Visão no aparelho e histórico real: design

**Status:** proposta, aguardando aprovação. Referência: `../famachapp-pwa` (só leitura).

## Objetivo

Trocar a prévia sem análise e os registros de exemplo pelo fluxo real do PWA: foto, detecção da mucosa, recorte, classificação, dados do animal, salvar e ver no Histórico. Tudo offline.

## Fora do escopo

Login, sync com a famacha-api, exportar ZIP, seleção múltipla, compartilhar, leitor BLE, vínculo com animal cadastrado, métricas/telemetria, inferência no servidor e opinião do analista na criação (depende do tipo de usuário, que vem do Perfil).

## Etapas

Cada uma tem plano, branch e PR próprios.

### 1. Histórico persistente (funciona no Expo Go, sem bloqueio)

- `HistoryRepo`: `list` (mais recente primeiro), `getById`, `save`, `update`, `remove`.
- Dados em `expo-sqlite`; fotos como arquivos em pasta permanente do app (`expo-file-system`). A foto da câmera fica no cache, que o Android pode apagar: `save` copia original e recorte, e `remove` apaga os dois.
- Guardar no banco o caminho relativo da foto: no iOS o caminho absoluto muda a cada atualização do app.
- `AnalysisRecord` ganha `detection`, `classification.rawClass`, `classification.famachaScore?` e `updatedAt`, para o sync futuro não exigir migração.
- `HistoryScreen` e `AnalysisDetailScreen` leem do repositório; o detalhe permite editar identificação e espécie e excluir, com confirmação.
- Exemplos continuam só em `__DEV__` até a etapa 3.

### 2. Pipeline de visão (precisa de development build)

> **Atualizado em 2026-12-26:** sem build por enquanto. Os modelos rodam no aparelho com `onnxruntime-web` numa página web oculta (componente DOM do Expo), offline depois do primeiro download: ver `src/features/diagnosis/vision/`. O desenho abaixo, com runtime nativo, vale para quando houver build.

`analyzePhoto(uri): Promise<PipelineOutput>`, com as regras do PWA:

| Regra | Valor |
| --- | --- |
| Lado maior mínimo da foto | 640 px |
| Lado maior para detectar | 1280 px |
| Luminância média mínima (BT.709, 0 a 255) | 70 |
| Confiança mínima da detecção | 0,50 |
| Largura alvo / mínima do recorte | 448 / 224 px |
| Lado maior ao decodificar para o recorte | 2560 px |
| JPEG do recorte | 0,92 |
| Classificador | `applySoftmax: false`, `mean` 0, `std` 1 |
| Decisão | FAMACHA 1 e 2: não vermifugar; 3 a 5 ou rótulo desconhecido: vermifugar |

- Ordem: tamanho, detector, redução, luminância, detecção, recorte, classificador. Nada em paralelo, como no PWA, por causa da memória.
- Erros próprios: foto pequena, escura, sem mucosa, modelo indisponível.
- Modelos baixados de `/api/models/<nome>.onnx`, conferidos pelo `sha256` do manifest e guardados em arquivo; depois do primeiro download, funciona offline. O cache do SDK é só em memória.
- Passar os bytes, não o caminho: só dos bytes o SDK lê nomes de classe e resolução.

### 3. Fluxo do resultado

- `ResultScreen` analisa ao abrir, mostra o andamento, o resultado e os painéis de erro do PWA (refazer pela câmera ou galeria).
- Formulário com identificação e espécie; salvar grava no `HistoryRepo`.
- Várias fotos: uma por vez, "Foto X de N", com pular.
- Remover os registros de exemplo.

## Pendências da etapa 2

1. **Tipo de entrada: resolvido.** Lidos em 2026-12-26 (manifest `9488303c41da`), os dois modelos têm entrada e saída `float32`, que o `/vision` nativo aceita:

   | Modelo | Entrada | Classes | Pesos | Tamanho |
   | --- | --- | --- | --- | --- |
   | `detect` | 1x3x320x320 | `ocular-mucosa` | float32 | 10,5 MB |
   | `classify` | 1x3x224x224 | `deworm`, `not_deworm` | float16, com `Cast` nas pontas | 2,9 MB |

   Falta confirmar num aparelho que o runtime nativo roda os pesos float16 do classificador.
2. **Pixels da foto.** O `/vision` nativo recebe pixels, não URI. A `dev` do SDK tem um decodificador de PNG, mas interno (só `measurePhotoLuminance` o usa). Pedir ao SDK uma função pública que devolva os pixels de uma foto já reduzida.
3. **Build.** `onnxruntime-react-native` não roda no Expo Go, e o projeto não tem `eas.json`. Usar EAS, porque a máquina local não faz build nativo.
4. **URL da famacha-api: resolvida.** `EXPO_PUBLIC_FAMACHA_API_URL`, documentada em `.env.example`. Manifest e modelos não pedem token.
5. **Desempenho.** O decodificador de PNG é JavaScript puro; medir com 1280 e 2560 px num celular modesto antes de fixar os tamanhos. O detector atual lê 320 px (o PWA dimensionou os 1280 para um de 640), então há espaço para reduzir, desde que o resultado continue igual ao do PWA.

## Validação

Comparar o app com o PWA nas mesmas fotos: mesma recomendação e confiança próxima, com a tolerância definida depois da primeira medição. É decisão de saúde animal: a etapa 3 não vai para `master` sem isso.
