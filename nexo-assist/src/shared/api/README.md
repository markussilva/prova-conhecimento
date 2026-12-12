# Transporte HTTP

request.ts oferece JSON autenticado, timeout, cancelamento e erros sem exposição de corpos internos. É usado pelas operações de conversa. Login/perfil mantêm adaptadores específicos existentes. Tokens só vão em headers; nunca em URL. SSE permanece pendente e exigirá transporte compatível com Bearer.
