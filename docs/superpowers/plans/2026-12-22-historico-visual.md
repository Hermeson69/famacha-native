# Histórico: ajuste visual pelos wireframes

Prevalece sobre `2026-12-22-historico-essencial.md`, sobre os wireframes e sobre mensagens anteriores.

> **Mudanças posteriores (print do app original), que prevalecem sobre os itens abaixo:** filtros rápidos são "Todos" e FAMACHA 1 a 5; "Limpar" remove os filtros aplicados e fecha o sheet; botão de filtros no fim da busca; período com dois `DatePicker` de cantos mais redondos, sem calendário no sheet; ovino e caprino em SVG; card sem seta e sem "ID: #"; fundos neutros no tema escuro.

**Referência:** `../famachapp-pwa/docs/wireframes/`: `Histórico.jpg`, `Filtro.jpg`, `Resultados do usuário.png` e `Resultados do Veterinario.png`. Abra as imagens antes de editar.

**Restrições:** sem commit, sem dependência nova, sem emulador nem build nativo, sem alterar o PWA. Manter os dados de exemplo, os rótulos de acessibilidade e as cores do tema (claro e escuro). Textos novos em `data.ts`. Se algum item já estiver feito, só confira.

## 1. Tela do Histórico

- [x] Remover os 4 cards de resumo: `StatsGrid`, `buildStats`, `HistoryStats`, textos e testes.
- [x] Cabeçalho: "Histórico" grande, em negrito, à esquerda. À direita, só o ícone de filtros, sem círculo nem borda, com contador quando houver filtro ativo. Sem menu de três pontos.
- [x] Busca em largura total, fundo `surface`, cantos arredondados, contorno/sombra bem leves. O botão de filtros sai do lado dela.
- [x] Três chips em pílula, sem bolinha: "Todos", "Vermifugar", "Não Vermifugar". Ativo: fundo `theme.colors.accent`, texto `theme.colors.accentText`. Inativo: fundo `surface`, contorno fino.
- [x] Lista por dia, título do dia na cor principal. Card: raio 16, contorno leve, padding 12, miniatura 64 com raio 8. Linhas: "ID: #..." em negrito; selo da recomendação + espécie + ícone de barras + confiança; calendário + data. Seta à direita. Confiança sem casas decimais, cortada e não arredondada (99,99% vira 99%). Sem o selo "FAMACHA n".

## 2. Sheet de filtros (`BottomSheet` do SDK)

Seções separadas por linha fina.

- [x] Cabeçalho "Filtrar Histórico" com fechar e "Redefinir" na cor principal, que zera só o rascunho.
- [x] Período: calendário do mês dentro do sheet, com intervalo, no lugar dos dois `DatePicker`. O `Calendar` do SDK só seleciona um dia: criar `components/RangeCalendar` em `history`, com `Date` puro. Primeiro toque define o início; o segundo, o fim (se for antes do início, inverte); o terceiro recomeça. Pontas em círculo cheio na cor principal, faixa suave entre elas, setas de mês, semana a partir do domingo. Selo com o intervalo (ex.: "5 - 30 Dez"). Só o início filtra daquele dia em diante. Gravar `yyyy-MM-dd` no fuso local.
- [x] Recomendação: "Validados", "Vermifugar", "Não Vermifugar" e "Pendentes", múltipla escolha, marcadas com contorno e fundo suave na cor principal, guardadas em `AdvancedFilter`. Vermifugar/Não Vermifugar somam entre si (OU), Validados/Pendentes também; os dois grupos se combinam com E. Conta como 1 filtro ativo.
- [x] Espécie Animal: dois cartões com ícone e nome; selecionado com contorno e fundo suave na cor principal.
- [x] Remover a Confiança Mínima por completo, mesmo estando no wireframe: `Slider`, `minConfidence`, `CONFIDENCE_EPSILON`, textos e testes. A confiança continua no card e no detalhe.
- [x] Rodapé fixo, na cor principal nos dois temas, nunca em preto e branco. "Aplicar Filtros" (2/3): fundo `accent`, texto e ícone em `accentText` (hoje o ícone usa `FIXED_COLORS.onBrand`). "Limpar" (1/3): fundo transparente, contorno e texto em `accent`, com `variant="ghost"` e contorno via `style`.

## 3. Resultado detalhado (só leitura)

- [x] Três cartões com raio 20, contorno leve, fundo suave.
- [x] Imagem com "Visualização" e alternador Original / Recorte em pílula, ativo com fundo `accent` e texto `accentText`. O `SegmentedControl` do SDK não permite essa cor: fazer um alternador local, acessível. Sem botão de compartilhar.
- [x] Resultado: quadro de 64 com contorno na cor do resultado e ícone; "Resultado da Análise" pequeno; recomendação em 24, negrito, na cor do resultado; linha; "Confiança do Modelo" com porcentagem e barra.
- [x] Informações Adicionais: identificação, os dois cartões de espécie (mesmo componente do sheet) com a do registro marcada, data e observações.
- [x] Escala FAMACHA de 1 a 5 no fim desse cartão, no lugar da linha "FAMACHA do analista". Criar `components/FamachaScale` em `history`, recebendo o `vetScore` do registro. Cores e medidas do PWA (`ResultPage/components/VetScorePicker.tsx` e `.vetBlock` a `.vetCellActive` em `ResultPage/styles.module.css`):
  - título "OPINIÃO DO ANALISTA", 12, negrito, espaçamento entre letras 0.4;
  - cinco quadros de largura igual, altura 56, raio pequeno, espaço de 8, número em negrito 18 branco;
  - fundos: 1 = `theme.colors.danger`, 2 = `#E66B4F`, 3 = `#E89B5B`, 4 = `#F2B98C`, 5 = `#F8D6BD`;
  - nível do registro com borda de 2 em `theme.colors.text` e 2 px acima dos outros;
  - embaixo, as duas faixas do wireframe do veterinário: "Não Vermifugar" (verde suave) sob 1 e 2, "Vermifugar" (vermelho suave) sob 3, 4 e 5, alinhadas às bordas dos quadros;
  - sem `vetScore`: nenhum quadro marcado e o texto "Pendente" ao lado do título;
  - não é botão: um único rótulo de acessibilidade, "FAMACHA do analista: 4 de 5" ou "FAMACHA do analista: pendente".
- [x] Botão "Voltar ao Início" em largura total, fundo `accent`, ícone de casa e texto em `accentText`.
- [x] Remover o `decodeURIComponent` do id: o Expo Router já entrega o parâmetro decodificado, e um id com "%" quebraria a tela.

## 4. Testes e verificação

- [x] Atualizar os testes e cobrir: intervalo do calendário (início, fim, inversão, recomeço); combinação das opções de Recomendação; "Redefinir" e "Limpar" sem afetar a lista até aplicar; id com "%"; escala com nível marcado e pendente.
- [x] Rodar, um de cada vez: `npx jest --maxWorkers=2`, `npx tsc --noEmit`, `npx expo lint`.
- [x] Comparar cada tela com o wireframe e listar no resumo as diferenças restantes e o que não foi verificado.
