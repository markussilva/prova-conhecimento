# LLMs e agent de atendimento

## Responsabilidades reais

`packages/agent` define `Interpreter`, `MastraInterpreter` e `DisabledInterpreter`. O único agent de produto desta base é `nexo-triage`, que retorna intenção, confiança, consulta, justificativa breve e fatos parciais do ticket via schema Zod. `ProcessarMensagemUseCase` executa a política e as consultas. O modelo não recebe acesso ao banco, token de usuário, segredo JWT nem ferramentas de escrita.

Não há múltiplos modelos conversando por turno: uma interpretação é suficiente para a fundação e reduz latência/custo. Especialização de agentes de desenvolvimento em `.agents/roles` é diferente desse agent do produto.

## Configurar sem alterar o cliente de desenvolvimento

Padrão: `LLM_MODE=disabled`. Para Mastra, informar `LLM_MODE=mastra`, `LLM_MODEL` no formato aceito pelo provedor e a chave correspondente no `.env`. Chaves pertencem ao backend; nunca ao frontend. A escolha do modelo da aplicação não troca o modelo, autenticação ou assinatura do cliente Codex/Claude usado para programar.

O usuário pediu orientação para escolher provedor/modelo; foi sugerido GPT-5.4 mini com US$ 1 para a primeira avaliação, sem ativação automática. Por isso nenhum provedor pago foi pré-ativado. A interface de modelo do Mastra mantém essa decisão reversível. Antes de escolher, testar um candidato econômico com saída estruturada, comparar contra um candidato mais capaz e registrar custo, latência e erros de política. Não há benchmark executado nesta entrega.

## Orçamento e segurança

- No máximo uma geração de interpretação por tentativa; `maxSteps=1`, até 500 tokens de saída e timeout de 20 segundos.
- Últimas 12 mensagens, no máximo 4.000 caracteres por mensagem do funcionário; 30 mensagens do funcionário por conversa.
- A fila tenta até três vezes. Isso pode repetir inferência e cobrar novamente se a chamada anterior foi concluída e a persistência falhou. Não prometer execução única de inferência.
- Confiança abaixo de 0,8 encaminha ao humano. Confiança é autoavaliação do modelo, não probabilidade calibrada.
- Prompts e histórico são dados sensíveis; não ficam nos logs. O provedor recebe o histórico limitado: avaliar retenção e política do provedor antes de dados reais.
- Input textual não pode mudar autorização ou executar SQL. Ferramentas usam identidade persistida, validação e dados reais.
- Prompt versionado `triage-v2`; resposta detalhada armazena apenas justificativa curta e resultado, sem raciocínio privado.

## Avaliação

Cenários em `evals/triage.json` são especificações de aceite para modelo real, não resultados de avaliação já executada. Testes Jest usam interpretação controlada para validar regras da aplicação. Ao mudar prompt/modelo, rodar cenários com várias reformulações e registrar: intenção, ferramentas esperadas/observadas, isolamento, qualidade factual, latência e custo. Casos de privacidade/confirmar escrita são bloqueadores independentemente da média geral. O executor e métricas foram implementados; a execução real segue pendente de chave e autorização de gasto.

## Mudança do prompt para triage-v2

A interpretação pode retornar `ticket` com campos parciais e impacto parcial. O backend combina com o contexto persistido e pergunta lacunas, preservando booleanos falsos. Não há campo do modelo para confirmar/selecionar IDs; comandos explícitos do funcionário são metadados persistidos no endpoint próprio. Casos de confirmação e cancelamento não fazem geração.

A mudança foi validada em testes de aplicação com interpretação controlada e integração HTTP/DB real. Os cenários de `evals/triage.json` foram revisados para exigir fatos não inventados e separação da autoridade de confirmação; a avaliação do modelo real permanece não executada, sem provedor pago ativado.

## Executor disponível

[Primeira configuração e custos](llm-onboarding.md). `pnpm eval:llm` gera relatório preflight sem chamar o modelo. `pnpm eval:llm:live` executa o dataset com limite de casos, reserva de custo estimada e preços configurados. Só há relatório de classificação/fatos parciais; os invariantes do fluxo completo permanecem explicitamente não executados por esse runner. Latência e usage são retornados pelo adaptador medido, sem prompts/raciocínio privado nos relatórios. Retries internos do SDK foram desabilitados; retries de processamento continuam explícitos na fila.
