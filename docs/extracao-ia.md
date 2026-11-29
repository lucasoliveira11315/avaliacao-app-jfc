# Extração de questões com IA no Firebase Spark

O processamento usa PDF.js no navegador e uma chamada `generateContentStream`
do Firebase AI Logic. Não depende de Cloud Functions, Storage ou serviços pagos
adicionais. O modelo escolhido ainda precisa estar disponível para o projeto no
nível gratuito; a configuração de thinking não libera modelos restritos.

## Comportamento

- Gemini 4 Hydrogen/Neon/Argon/Carbon e Gemini 3.5–3.8 Flash usam `LOW`.
- Gemini 3.1/3.5 Flash-Lite usam `MINIMAL`. Modelos desconhecidos mantêm seu padrão.
- O modelo procura gabaritos em todo o documento antes de emitir questões e deve
  copiar apenas respostas explicitamente identificadas. Não resolve questões.
- Cada questão informa situação do gabarito (`identificado`, `ausente`, `ambiguo`
  ou `anulada`), página, referência curta e caderno, quando explícito.
- Somente um gabarito identificado, com letra existente entre as alternativas,
  página válida e referência, pode preencher a resposta correta. Sem isso, a
  resposta fica pendente e o professor precisa selecioná-la antes de salvar.
- Um schema substitui os exemplos extensos de JSON. O leitor incremental aceita
  apenas objetos completos e trata strings, escapes, arrays e LaTeX.
- As questões são publicadas após validação e recortes. O PDF aberto e até três
  páginas renderizadas são reutilizados. Objetos publicados nunca são substituídos
  pela resposta agregada, preservando edições e exclusões durante o streaming.
- A edição é permitida durante a extração, mas o salvamento individual/em lote
  aguarda o fim. Cancelar importação interrompe a chamada e limpa a revisão;
  sair da tela também aborta a requisição. Não há execução com a página fechada.
- Uma falha posterior à primeira questão interrompe a importação e preserva os
  resultados parciais. A interface avisa que é necessário conferir possíveis
  faltas; não há garantia automática de completude documental.
- A referência do gabarito acompanha a criação, edição e cópia no banco. A origem
  da resposta distingue a letra extraída do PDF de uma seleção diferente do professor.

## Recuperação

Somente falhas transitórias conhecidas (HTTP 408/429/500/502/503/504, falha de rede
ou timeout identificado) podem provocar nova chamada. No máximo três tentativas:
o modelo inicial, uma repetição e um único alternativo da lista configurada.
As esperas são de 1 e 2 segundos e podem ser canceladas. Quota diária identificada,
erros de autenticação, App Check, modelo ausente, requisição inválida, validação,
bloqueio de conteúdo ou resposta incompleta não disparam essa sequência.

Depois de qualquer questão validada, não há repetição automática: isso evita
duplicatas e reenvio de todo o PDF. O cancelamento local não garante restituição
da quota já consumida pelo provedor.

## Métricas

O console do navegador recebe eventos `[Extração IA] tentativa` e
`[Extração IA] conclusão`, sem PDF ou texto de questões nas métricas.
São registrados modelo, configuração de thinking, tempo de preparação,
tempo até o primeiro trecho, tempo até a primeira questão pronta, duração,
resultado e quantidade de questões.

`usageMetadata` contém os campos entregues pelo SDK, incluindo
`promptTokenCount`, `candidatesTokenCount`, `thoughtsTokenCount` e
`totalTokenCount`. As contagens dos chunks não são somadas: usa-se a metadata
agregada ou a última disponível. O SDK instalado pode não copiar a metadata para
a resposta agregada, por isso também se aproveita o chunk de término.
`usageMetadataCompleta` distingue uma contagem final conhecida de dados parciais.
Uma falha sem metadata é registrada com `null`, nunca como consumo zero. Se o SDK
descartar um evento contendo apenas metadata, a contagem final poderá ficar
indisponível; nenhum número é estimado nesse caso.

Para comparar qualidade/latência, repetir documentos representativos com a mesma
configuração e conferir omissões, alternativas, matemática, gabarito e recortes.
Os tempos incluem operações locais; streaming não implica redução de tokens.
Não se deve inferir economia sem uma comparação real com o fluxo anterior.

## Validação local

```bash
npm run test:ia
npm run build
```

Os testes usam o runner nativo do Node, respostas simuladas e uma integração com
o SDK real interceptando `fetch`. Nenhum teste chama a IA ou consome quota.
Eles verificam fragmentação do JSON, referências de gabarito, tentativas,
cancelamento, preservação de resultados parciais e serialização/streaming do SDK.
Não substituem avaliação visual com PDFs reais.

Referências oficiais:

- [Thinking](https://firebase.google.com/docs/ai-logic/thinking)
- [Saída estruturada](https://firebase.google.com/docs/ai-logic/generate-structured-output)
- [PDF e streaming](https://firebase.google.com/docs/ai-logic/analyze-documents)
- [Quotas](https://firebase.google.com/docs/ai-logic/quotas)
