# Configuração pública

Validar VITE_ASSIST_API_URL ao implementar o cliente. Variáveis VITE_ são públicas e entram no bundle: nunca incluir JWT_SECRET, chaves de IA ou URLs/credenciais dos bancos. O proxy Vite /api serve apenas ao desenvolvimento.
