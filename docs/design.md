# Interface planejada

Nenhuma interface foi implementada nesta etapa. Referência: Anexo C do PRD v5, que liga ao protótipo Pencil. Antes de iniciar a fase visual, abrir o protótipo e conferir telas, não usar somente o texto extraído como referência de layout.

Telas: login; abertura de chamado com perguntas e draft; consulta com seleção e prazo; console de conversa aguardando; console em atendimento humano. Ações do agent devem aparecer acima da resposta, com detalhe acessível de intenção, ação, confiança, justificativa breve, regras/fontes e resultado. Não mostrar raciocínio privado do modelo.

Estados: enviando, em processamento, reconectando SSE, erro recuperável, limite de 30 mensagens, aguardando analista, analista atendendo e encerrada. Desabilitar envio automático quando não estiver em agent; ações de analista dependem de papel e atribuição, sempre revalidadas no servidor.

SSE atual usa header Bearer e snapshots persistidos. Cliente futuro pode consumir via `fetch` streaming; `EventSource` nativo não aceita header Bearer arbitrário. Não colocar token em query string. Cards, opções rápidas e confirmação visual ainda precisarão de contratos tipados além da resposta textual atual.
