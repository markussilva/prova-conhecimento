# Perfis adaptados do Agency Agents

Adaptação consultada em 22/11/2026 do repositório [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents), branch `main`. As referências abaixo são mutáveis; esta entrega não fixa um commit upstream nem configura sincronização automática. Licença MIT preservada em [LICENSE.agency-agents](LICENSE.agency-agents).

| Perfil local                      | Fonte upstream                                                                                                                                                                                                                                        | Gap que orienta                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [frontend](frontend.md)           | [Frontend Developer](https://github.com/msitarzewski/agency-agents/blob/main/engineering/engineering-frontend-developer.md)                                                                                                                           | Console React e transporte SSE autenticado                                  |
| [qa-e2e](qa-e2e.md)               | [Test Automation Engineer](https://github.com/msitarzewski/agency-agents/blob/main/testing/testing-test-automation-engineer.md) e [Evidence Collector](https://github.com/msitarzewski/agency-agents/blob/main/testing/testing-evidence-collector.md) | Aceite de jornadas, permissões, reconexão e evidência visual/comportamental |
| [accessibility](accessibility.md) | [Accessibility Auditor](https://github.com/msitarzewski/agency-agents/blob/main/testing/testing-accessibility-auditor.md)                                                                                                                             | Teclado, foco, responsividade e revisão de acessibilidade                   |

## Uso

A partir da raiz do repositório, solicite, por exemplo: “Leia `nexo-assist/.agents/roles/qa-e2e.md` e revise a jornada de confirmação; entregue achados e lacunas sem alterar código”. Para implementação, atribua explicitamente a jornada e os arquivos ou área de atuação.

Estes arquivos são instruções de trabalho no padrão dos perfis existentes do backend. Não são cadastro de agentes no cliente, instalador, skill ou orquestrador. Não instalam ferramentas nem autorizam subagentes, mudanças de modelo, chamadas pagas, commits ou publicação. As instruções do repositório e a autorização da sessão continuam aplicáveis.

## Apontamentos da adaptação

- Mantidas orientações de implementação React, acessibilidade, seletores semânticos, testes por condição, dados isolados e achados reproduzíveis.
- Substituídos exemplos genéricos por contratos do Nexo Assist: Bearer em memória/header, draft ativo, requestId, ownership, atribuição humana e SSE por snapshots.
- Omitidos personalidade/memória persistente presumida, scripts externos, exemplos de cookies/storageState incompatíveis com a sessão em memória e exigências automáticas de CI/merge ou dez repetições de testes.
- Coleta de evidências incorporada ao QA para evitar responsabilidade duplicada. Ausência de execução permanece explícita; não há quota de defeitos nem certificação automática.
- Backend mantém seus cinco perfis em `../../../nexo-assist-api/.agents/roles/`. O `ai-quality` existente continua responsável por avaliação de IA; B-05/fase 5 exigem execução real e orçamento autorizado. Promptfoo não foi instalado nesta adaptação.
- Hardening B-17c continua uma pendência operacional do backend; estes perfis de frontend não comprovam recuperação de disco, energia ou failover.

## Limite desta entrega

Foram criados perfis e documentação de origem/uso. Nenhuma jornada, auditoria de acessibilidade, suíte E2E, integração SSE ou avaliação com modelo real foi executada por esta adaptação. Status funcional permanece nos roadmaps de cada projeto; evidências de futuras execuções pertencem aos respectivos `docs/quality.md`.
