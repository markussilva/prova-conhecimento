# Transporte HTTP e SSE

Destino do cliente HTTP comum e transporte SSE autenticado. Usar configuração pública de shared/config, tratar erros e AbortSignal. Reutilizar requestId ao repetir a mesma escrita. SSE requer Authorization: Bearer; EventSource nativo não permite esse header, então a integração deverá usar transporte compatível ou revisar explicitamente o contrato. Não enviar tokens pela URL. Não há requests implementados ainda.
