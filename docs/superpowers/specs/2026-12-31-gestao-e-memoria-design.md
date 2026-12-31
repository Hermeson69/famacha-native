# Gestão e memória da análise: desenho

Aprovado em 31/12/2026. Referência: `famachapp-pwa`, branch `dev` (0.20.1).

**Por quê:** a aba Gestão do app é só um aviso de migração, e o PWA já tem o módulo em uso. O PWA também corrigiu falhas de memória em celulares; duas delas ainda têm equivalente aqui.

## Entregas, nesta ordem

Cada uma tem plano próprio, execução no agy, revisão e commits do Claude.

1. **Memória:** só um modelo aberto quando faltar espaço; a foto inteira aberta duas vezes por análise, e não quatro; temporários da análise apagados.
2. **Base da Gestão:** dados no SQLite, fila offline e sincronização com a famacha-api (`createOfflineSync` do SDK, com `expo-network`). Exige login. Sair da conta apaga os dados da Gestão, com aviso se houver pendência, e mantém o Histórico.
3. **Cadastros:** propriedades, rebanhos, lotes, animais e medicamentos, com busca, filtros, validações e bloqueios de exclusão do PWA.
4. **Ficha do animal:** verminose, pesagens, ocorrências, vacinações e movimentações, e o vínculo da análise pelo brinco.

## Fora do escopo

- Enviar as análises para a conta. O vínculo entre análise e animal fica só no aparelho, e a verminose sobe sem `analysis_id`.
- Aviso de sincronização com o Rumisys (branch sem merge no PWA).
- Build nativo: tudo roda no Expo Go.

## Caminhos considerados

- **Quatro entregas em sequência (escolhido):** cada parte é revisada e testada no aparelho antes da próxima.
- **Tudo de uma vez:** termina em um PR só, grande demais para revisar.
- **Incluir o envio das análises:** o vínculo apareceria também no PWA, mas acrescenta uma etapa grande, com envio de fotos.

## Memória: o que o PWA corrigiu e a situação aqui

| Correção no PWA | Aqui |
|---|---|
| Abrir um modelo por vez (`a0a2d07`) | já é assim |
| Uma sessão só quando falta memória (`62cf4d7`) | **falta** |
| Não abrir a foto inteira (`0c656d5`) | **parcial:** uma por vez, mas quatro vezes |
| Fotos entre telas só pela memória (`94c0e9f`) | já é assim |
| Não trocar o modelo no meio do lote (`cb75bc5`) | não se aplica: os modelos só são trocados ao abrir a página |
| Copiar a foto da galeria na escolha (`adfb60a`) | não se aplica: o seletor já entrega uma cópia no cache |

Os problemas foram achados lendo o código; nenhum foi reproduzido no aparelho.
