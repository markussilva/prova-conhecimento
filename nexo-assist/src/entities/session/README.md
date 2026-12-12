# Sessão e perfil

Contexto, hook e tipo de sessão compartilhados. Token e e-mail são mantidos em memória pelo provider da aplicação. api/get-profile e model/use-profile consultam a própria identidade pelo contrato HTTP protegido. Nome e papel vêm do servidor; apresentação não concede autorização. Sem persistência de senha/token ou refresh nesta etapa.
