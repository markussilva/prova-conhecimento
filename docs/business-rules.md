# Regras do service desk

Fonte funcional: PRD v5, Anexo A. As premissas abaixo completam lacunas do documento e precisam de revisão de produto antes de uso real.

| ID    | Regra                                                              | Implementação atual                                                                                                                  |
| ----- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| RN-01 | INC: falha; REQ: acesso, equipamento ou software                   | Enum validado e campos extraídos via schema; qualidade do modelo real ainda não avaliada                                             |
| RN-02 | Categorias: Acesso, Rede e VPN, Hardware, Software, E-mail, Outros | Enum do contrato                                                                                                                     |
| RN-03 | Prioridade combina impacto e urgência                              | `classifyPriority`: equipe/empresa parada → crítica; pessoa parada ou compromisso hoje → alta; alternativa → média; restante → baixa |
| RN-04 | SLA para primeira resposta e cada atualização                      | Crítica +1h corrida; alta +4h úteis; média +30h úteis; baixa +50h úteis; rascunho confirmado renova prazo                            |
| RN-05 | Criar/atualizar só após rascunho confirmado com todos os campos    | Prepare/confirm no chat; comando explícito ligado ao draft ativo, snapshot e expiração                                               |
| RN-06 | Atualizar duplicado aberto; reabrir resolvido até 7 dias           | Chave/título/categoria normalizados + dono, seleção explícita e janela inclusiva de 168h; semântica pendente                         |
| RN-07 | Transferir se solicitado, crítico, vencido ou inseguro             | Pedido, confiança baixa, falha esgotada, vencimento e impacto crítico transferem com extrato de contexto                             |
| RN-08 | Ticket só para quem o abriu                                        | `owner_id` do JWT em todas as consultas/mutações; contexto delegado vem do banco                                                     |
| RN-09 | Apenas TI; outros assuntos redirecionados                          | Intenção estruturada e resposta determinística; avaliar modelo real                                                                  |
| RN-10 | Agent pausado esperando ou com analista                            | Máquina de estados; versão revalidada na conclusão de job                                                                            |
| RN-11 | Máximo 30 mensagens por sessão                                     | Premissa: 30 mensagens do funcionário por conversa persistida, inclusive após reconexão; respostas não contam                        |
| RN-12 | Falhas transitórias não podem criar sucesso fictício               | Timeout HTTP 5s, LLM 20s, 3 tentativas exponenciais, failed retido; esgotamento tenta handoff persistido                             |
| RN-13 | Retomada após restart                                              | Conversas, mensagens, estados, tickets e drafts em PostgreSQL; Redis com AOF                                                         |
| RN-14 | Transparência por resposta                                         | Intenção, ação, confiança, justificativa breve, regras/fontes, modelo/versão; sem raciocínio privado                                 |

## Calendário e expiração

Premissa: horário do artigo de exemplo vale para SLA útil: segunda a sexta, 08h–18h, America/Cuiaba, sem feriados. Dia útil equivale a 10 horas abertas. Crítica vale 24/7. `now > deadline` significa vencido; no limite exato ainda não venceu. Tickets resolvidos não vencem. Reconhecimento de compromisso no mesmo dia deve usar o fuso do calendário.

A confirmação do rascunho é uma atualização e reinicia prazo. Ações explícitas do analista no ticket renovam o SLA pela mesma política; notas ficam em auditoria sem apagar a descrição. Data futura de resolução não permite reabertura. Mais de 7 dias exige novo ticket. Data de criação/atualização vem do banco/servidor.

## Confirmação e duplicidade

O usuário deve ver o payload, prioridade, operação e alvo antes de confirmar o ID do draft. Enviar apenas `confirmed: true` com novo payload não é aceito. Draft confirmado não pode ser editado; repetição retorna resultado anterior. Mudança concorrente no ticket invalida o draft ainda não confirmado. O matching atual é exato por chave explícita; não afirmar deduplicação semântica até a etapa correspondente.

## Handoff e autorização

Estados: `agent → waiting → human → agent` ou `waiting/human → closed`. Somente analista assume/devolve/encerra. Enquanto em `human`, somente o analista atribuído altera o atendimento. Funcionário pode transferir a própria conversa; contexto é um resumo explícito ou extrato das últimas mensagens. A resposta automática de encaminhamento é persistida antes de entrar em waiting.

O endpoint de tickets não amplia visibilidade para `role=analyst`: ele continua retornando tickets do próprio `sub`. O painel `GET /conversations/:id/tickets` verifica atribuição ativa e delega o proprietário persistido por HTTP. Não contornar essa pendência aceitando `ownerId` arbitrário na URL/body.

## Comandos e mensagens humanas

Confirmar/cancelar exige draft ativo da própria conversa e requestId único. Texto livre ou saída do LLM não aciona confirmação. Ao editar dados antes de confirmar, um novo draft substitui o ativo; confirmar o anterior dá `DRAFT_NOT_ACTIVE`. Cancelamento limpa contexto sem alterar ticket. Expiração/stale preservam fatos para revisão e novo draft.

No atendimento humano, funcionário usa `human-messages` em waiting/human; analista somente em human quando atribuído. Mensagens humanas não geram jobs do agent, e mensagens do funcionário continuam contando para o limite de 30. Trocar de atendimento não autoriza consulta de tickets após devolver/encerrar. Mensagem humana de chat não renova SLA do ticket. A atualização explícita comment/transfer/resolve pelo analista atribuído renova prazo, verifica versão e registra auditoria/idempotência.

## Recuperação operacional

Um failed não recebe tentativas ilimitadas automaticamente. O operador analyst solicita reprocessamento de mensagem sem resposta, não cancelada e com conversa em agent. O pedido é durável e idempotente; broker indisponível não bloqueia sua gravação. Não reprocessar respostas já concluídas nem reativar conversas com humano por esse mecanismo.
