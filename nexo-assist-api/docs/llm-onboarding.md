# Primeira avaliação com API de IA

## Sugestão para este desafio

Começar comparando resultados com **OpenAI GPT-5.4 mini**, usando `openai/gpt-5.4-mini` no Mastra. O modelo tem saída estruturada e preço padrão informado de US$ 0,75 por milhão de tokens de entrada e US$ 4,50 por milhão de saída. Fonte oficial consultada nesta sessão: [modelo/preços](https://developers.openai.com/api/docs/models/gpt-5.4-mini).

Sugestão de orçamento inicial: **US$ 1 somente para avaliações**, não uma compra executada ou limite de faturamento configurado na conta. Exemplo aritmético: 50.000 tokens de entrada + 5.000 de saída custariam aproximadamente US$ 0,06 nesses preços, antes de impostos. Uso real depende do histórico, schema, saída e regras do provedor.

A escolha é uma hipótese inicial para medir qualidade/custo no desafio; não há benchmark real comprovando que seja o melhor modelo. GPT-4.1 mini foi consultado, mas aparece como deprecated na documentação, por isso não foi escolhido como início de uma integração nova.

## Configurar a conta e a chave

Siga o [quickstart oficial](https://developers.openai.com/api/docs/quickstart) para preparar a conta/projeto de API e uma chave de servidor. O plugin OpenAI Developers é opcional para ajuda guiada; nenhum plugin ou projeto remoto foi instalado/criado nesta tarefa.

Coloque a chave **somente no `.env` local**, nunca em chat, frontend ou arquivo versionado. Não é necessário ativar o modelo do chat para avaliar o dataset:

```dotenv
LLM_MODE=disabled
EVAL_MODEL=openai/gpt-5.4-mini
OPENAI_API_KEY=sua_chave_local
EVAL_MAX_CASES=11
EVAL_MAX_SPEND_USD=1
EVAL_INPUT_USD_PER_MILLION=0.75
EVAL_OUTPUT_USD_PER_MILLION=4.50
```

Os valores de preços devem ser revalidados antes de cada experimento; para outro modelo, informe preços correspondentes. Essa configuração é uma sugestão documentada: o `.env` do usuário não foi alterado automaticamente.

## Executar e interpretar

```sh
pnpm eval:llm
```

Preflight valida dataset, modelo, orçamento e presença da chave, gera `evals/results/latest-preflight.json` e **não chama o provedor**. Com configuração incompleta, informa `blocked` sem fingir execução real.

Somente após configurar a chave e autorizar o gasto, executar:

```sh
pnpm eval:llm:live
```

A avaliação é sequencial, limitada a EVAL_MAX_CASES, uma geração por caso, 500 tokens de saída, timeout de 20s e sem retries internos de SDK. O relatório guarda IDs dos casos, intenção esperada/observada, checagens parciais, latência, usage e custo estimado, sem chave, prompts completos, raciocínio privado ou conteúdo de funcionário.

Há reserva conservadora estimada antes de cada chamada e interrupção das próximas chamadas se não houver orçamento; valores reportados pelo provedor alimentam o custo posterior. **Isso não é um hard cap de cobrança da conta**: impostos, regras do provedor e chamadas com falha/usage ausente não podem ser medidos perfeitamente por esse controle. Em erro ou usage ausente, a rodada para, preservando o relatório.

`completed_classification_only` significa que a rodada de classificação terminou sem divergências nessas checagens; `completed_with_mismatches` retorna exit code 1. Bloqueio, orçamento insuficiente ou erro de request retorna exit code 2 no modo live. Invariantes do fluxo completo ficam explicitamente `not_executed`: a classificação não comprova, sozinha, aplicabilidade de artigos, efeitos de ferramentas, privacidade ponta a ponta ou matching semântico. Esses aspectos usam testes de integração e revisão própria.

## Ativar o chat depois da avaliação

Se os resultados forem aceitos, configurar também `LLM_MODE=mastra` e `LLM_MODEL=openai/gpt-5.4-mini`. Isso ativa inferência do atendimento e seu custo normal; o orçamento EVAL_MAX_SPEND_USD pertence apenas ao executor de avaliação. O projeto continua em modo disabled até essa alteração deliberada.

Estado desta rodada: nenhuma chave estava configurada. Só o preflight foi executado; nenhuma chamada paga ou avaliação real foi realizada.
