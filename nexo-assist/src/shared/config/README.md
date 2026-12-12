# Configuração pública

environment.ts resolve VITE_ASSIST_API_URL (default /api/v1), usado pelo contrato de login. Variáveis VITE_ são públicas: nunca incluir JWT_SECRET, chaves de IA ou credenciais dos bancos. Proxy Vite /api é exclusivo de desenvolvimento.
