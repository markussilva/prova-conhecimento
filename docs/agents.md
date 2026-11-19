# Agentes de desenvolvimento

Os perfis em `.agents/roles/*.md` são instruções portáveis para trabalho especializado. Não são processos em execução, agentes de atendimento, plugins instalados ou configuração nativa de multiagentes. Um cliente pode carregá-los manualmente ao delegar uma tarefa autorizada. Todos começam por `AGENTS.md`. Há entradas correspondentes em `.cursor/agents`, seguindo a organização observada no MoveMT, além de um perfil `coverage-reviewer`. A descoberta pelo cliente Cursor não foi verificada nesta sessão.

| Perfil     | Escopo                                | Entrega                                                     |
| ---------- | ------------------------------------- | ----------------------------------------------------------- |
| backend    | NestJS, contratos e wiring            | Código compilável no padrão MoveMT                          |
| domain     | Anexo A, casos de uso e políticas     | Regras testáveis e exemplos de fronteira                    |
| queues     | Outbox, Redis, BullMQ e recuperação   | Entrega idempotente, concorrência e falhas documentadas     |
| ai-quality | Prompts, modelos e avaliações         | Intenções verificadas, fontes reais e orçamento explícito   |
| reviewer   | Autorização, qualidade e consistência | Achados reproduzíveis e validações, sem mudanças implícitas |

Ao delegar: fornecer objetivo, arquivos permitidos, contexto mínimo, dependências, critério de aceite e verificações. Não atribuir o mesmo arquivo a dois escritores. O coordenador integra contratos e lockfile. Usar modelo da sessão salvo política explícita; não adicionar proxy ou API paga. Revisões são somente leitura por padrão.

Adaptações do toolkit: instruções portáveis, divisão de documentos por responsabilidade, verificação proporcional ao risco, continuidade no plano e relato honesto de ferramentas/checagens. Não foram adotados Next.js, Drizzle, hooks, plugins ou modelos pessoais por simples cópia de template.
