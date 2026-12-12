# Nexo Assist — instruções do backend

Todos os caminhos e comandos deste arquivo são relativos a `nexo-assist-api/`. Frontend fica em `../nexo-assist/`, com instruções próprias. O Git é único no diretório pai.

Leia `PRODUCT.md`, `docs/architecture.md` e as regras relevantes de `docs/business-rules.md` antes de alterar comportamento. Consulte `docs/roadmap.md` para separar a fundação atual do produto planejado.

## Comandos

- Instalar: `pnpm install --frozen-lockfile`.
- Verificar: `pnpm check`; cobertura do núcleo: `pnpm test:coverage`; formatação: `pnpm format:check`.
- Ambiente local: `docs/setup.md`; contratos: `docs/api.md`.

## Estrutura

Use o padrão cleanArqui + DDD: `apps/<serviço>/src/modules/<domínio>/{domain,application,infrastructure}`. Uma operação por classe em `application/usecases`. Controllers autenticam, validam e delegam. SQL pertence aos repositórios de infraestrutura; portas pertencem a `domain`. Pacotes não importam aplicações. Não criar um Domain Service paralelo para cada use case.

Identidade vem do JWT/contexto persistido, nunca do body ou do texto do LLM. Toda consulta e mutação de ticket inclui o proprietário. Não consultar bancos de outros serviços; usar API autenticada. Banco/Redis guardam conteúdo sensível: não registrar prompts, corpos completos, tokens ou chaves nos logs.

Migrations têm `up`/`down`; não usar `synchronize` nem executar migrations em build ou request. Preservar atomicidade, ID estável de job, retentativas e confirmação. Mudança de prompt também exige revisão dos cenários de avaliação.

## Trabalho e documentação

Mantenha o menor escopo que resolve a tarefa, preserve alterações existentes e execute verificações relevantes. Diferencie código escrito, teste local e integração comprovada. Não declare serviço, plugin, avaliação de LLM ou revisão independente como executado só porque existe um arquivo de configuração.

Os perfis em `.agents/roles/` orientam tarefas especializadas. Eles não instalam ferramentas nem iniciam agentes automaticamente. Delegação depende de autorização da sessão e de suporte da ferramenta; não alterar silenciosamente o modelo ou provedor do cliente. Um escritor por arquivo ao delegar; coordenação cuida de contratos, dependências e lockfile.

O hook pre-push compartilhado fica no diretório pai e executa check e formatação dos dois projetos; instalação e comandos estão no AGENTS.md da raiz. Sem bloqueios de branch, obrigatoriedade de worktree ou publicação automática. O repositório Git fica no diretório pai; esta pasta é a raiz do workspace backend. Não criar commits, enviar mensagens externas ou publicar sem solicitação. Aprovações de escrita em sistemas externos não são concedidas pelo PRD.

## Entrega

Reporte comportamento, contratos/migrations, verificações executadas e limites reais. Atualize o documento responsável: produto em `PRODUCT.md`; decisões em `docs/architecture.md`; regras em `docs/business-rules.md`; plano em `docs/roadmap.md`; evidências em `docs/quality.md`. Não duplicar status em vários arquivos.
