# Histórico essencial — Implementation Plan

> **For agentic workers:** execute as tasks em ordem, marcando os checkboxes. Se um passo não der o resultado esperado, pare e relate.

**Goal:** Histórico igual ao do PWA (busca, chips, sheet de filtros, listagem) e o resultado detalhado ao tocar numa análise.

**Architecture:** Tudo em `src/features/history`; as rotas só reexportam. Como a análise por IA ainda não existe, os registros vêm de uma fonte em memória, com exemplos só em desenvolvimento.

**Spec:** este documento. **Referência visual e de regras:** `../famachapp-pwa/src/features/history/pages/HistoryPage/` e `../famachapp-pwa/src/features/diagnosis/pages/ResultPage/` (só leitura).

## Global Constraints

- Valem todas as Global Constraints de `2026-12-22-camera-permissoes-erros.md`: sem commit, sem emulador, sem build nativo, sem mexer em outros repositórios, Jest com `--maxWorkers=2`, sem `any`, cast ou `ts-ignore`.
- Nenhuma dependência nova. Use o SDK: `BottomSheet` (`/animated`), `useDraftFilters` (`/hooks`), `relativeDayLabel` e `formatPercent` (`/utils`), `AppBar`, `DatePicker`, `Slider`, `SegmentedControl`, `Button`, `EmptyState` (`/ui`).
- Medidas, textos e cores iguais aos CSS do PWA, com `theme.colors` e tokens de `@/styles`. Faltando um tom "soft" (vermifugar, nao-vermifugar, info, accent), porte de `../famachapp-pwa/src/styles/tokens.css` para `src/styles/tokens.ts`, claro e escuro.
- **Fora do escopo:** seleção múltipla, exportar, excluir, compartilhar, editar, sync, login, métricas, salvar análise nova, layout de desktop.

## Review Focus

1. Registros de exemplo nunca aparecem fora de `__DEV__`.
2. Fechar o sheet sem aplicar descarta o rascunho.
3. Data "até" inclui o dia inteiro, no fuso local (Brasil), sem perder registros do dia.
4. Detalhe com id inexistente mostra estado vazio, não erro.
5. Registro sem imagem mostra um espaço reservado, não uma imagem quebrada.

---

### Task 1: Dados e filtros

**Files:** `src/features/history/{types,records,format}.ts`, `src/features/history/filters/{data,utils,index}.ts`; testes em `src/features/history/__tests__/{filters,format}.test.ts`.

**Interfaces — Produces:**
```ts
export type AnalysisRecord = {
  id: string; createdAt: number;
  imageOriginalUri: string | null; imageCropUri: string | null;
  classification: { recommendation: FamachaRecommendation; confidence: number };
  animalId: string; species: Species; vetScore: VetScore | null; notes: string;
};
export function getRecords(): readonly AnalysisRecord[];           // [] fora de __DEV__
export function getRecordById(id: string): AnalysisRecord | null;
export function filterRecords(records, filter, advanced, query): AnalysisRecord[];
```

- [ ] **Step 1:** Testes que falham: chips (5 valores), busca por `animalId` e `notes` sem diferenciar maiúsculas, espécie, confiança mínima (100% aceita 0,9995), período com registro às 23:59 do dia "até", contagem de filtros ativos, agrupamento por dia, `formatConfidence(0.99996)` → `99,99%`, `formatDateTime` → `dd/mm/aaaa às hh:mm`.
- [ ] **Step 2:** Porte `filters/data.ts`, `filters/utils.ts`, `utils.ts`, `famachaLabel.ts` e `format.ts` do PWA para os tipos acima.
- [ ] **Step 3:** `records.ts` com 8 exemplos atrás de `__DEV__`, em 3 dias (hoje, ontem, 5 dias atrás), cobrindo as duas recomendações, as duas espécies, com e sem `vetScore`. Imagens `null` e `notes: 'Registro de exemplo'`.
- [ ] **Step 4:** `npx jest src/features/history --maxWorkers=2` → PASS.

### Task 2: Tela do Histórico

**Files:** `src/features/history/screens/HistoryScreen/`, `src/features/history/components/{StatsGrid,SearchToolbar,FilterPills,FilterSheet,RecordCard}/`, cada um com `index.tsx` + `styles.module.ts`; teste `__tests__/HistoryScreen.test.tsx`.

- [ ] **Step 1:** Testes que falham:
  - tocar no botão "Filtrar histórico" abre o sheet "Filtrar Histórico"
  - escolher "Caprino" não muda a lista até "Aplicar Filtros"; depois só há caprinos e o botão mostra o contador `1`
  - fechar o sheet sem aplicar e reabrir: "Caprino" desmarcado
  - "Limpar" só zera o rascunho
  - chip "Vermifugar" e busca filtram a lista
  - sem registros: "Nenhuma análise encontrada" e "Capture uma imagem na Home para começar a registrar análises."; com filtro sem resultado: "Tente outro filtro ou termo de busca."
  - tocar num card chama `router.push('/result/<id>')`
- [ ] **Step 2:** Ordem da tela: `AppBar` "Histórico", resumo (4 cartões, 2 por linha), busca + botão de filtros com contador, chips em rolagem horizontal, lista. Use uma `SectionList` única: resumo, busca e chips no `ListHeaderComponent` como elemento (não função), para o teclado não fechar ao digitar. `paddingBottom: BOTTOM_TAB_INSET`.
- [ ] **Step 3:** `FilterSheet` sobre o `BottomSheet`: Período (De / Até, um limita o outro), Espécie Animal (Ovino / Caprino), Confiança Mínima (0 a 100%, passo 5) e rodapé "Limpar" (1/3) e "Aplicar Filtros" (2/3). Aplicar fecha; fechar de qualquer outro jeito chama `discard()`.
- [ ] **Step 4:** `RecordCard`: miniatura 64, `ID: #<animal>`, selo da recomendação, espécie, confiança, selo `FAMACHA n` quando houver `vetScore`, data e seta.
- [ ] **Step 5:** `npx jest src/features/history --maxWorkers=2` → PASS.

### Task 3: Resultado detalhado

**Files:** `src/app/result/[id].tsx` (com o `ErrorBoundary` como nas outras telas), `src/app/_layout.tsx` (`result/[id]`), `src/core/constants/routes.ts`, `src/features/history/screens/AnalysisDetailScreen/`; teste `__tests__/AnalysisDetailScreen.test.tsx`. `src/app/result.tsx` (prévia) continua como está.

**Interfaces — Produces:** `resultDetail(id: string): Href` em `routes.ts`, com o `id` codificado.

- [ ] **Step 1:** Testes que falham: mostra recomendação, confiança, animal, espécie e data; "Recorte" troca a imagem; `vetScore` nulo mostra "Pendente"; id inexistente mostra "Análise não encontrada" e "Voltar ao histórico".
- [ ] **Step 2:** `AppBar` "Resultados da Análise" com voltar; cartão da imagem 4:3 com Original / Recorte; cartão "Resultado da Análise" (ícone, recomendação, "Confiança do Modelo" e barra), igual ao `RecommendationCard`; cartão "Informações Adicionais" só de leitura: Identificação do Animal, Espécie do Animal, FAMACHA do analista, Data da análise e Observações (se houver).
- [ ] **Step 3:** Atualize no README a linha do Histórico: pronto, com dados de exemplo em desenvolvimento.
- [ ] **Step 4:** Um de cada vez: `npx jest --maxWorkers=2`, `npx tsc --noEmit`, `npx expo lint` → sem erro.
