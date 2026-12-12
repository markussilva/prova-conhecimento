const configuredUrl = import.meta.env?.VITE_ASSIST_API_URL ?? '/api/v1';
if (!configuredUrl.startsWith('/') && !/^https?:\/\//.test(configuredUrl)) {
  throw new Error('VITE_ASSIST_API_URL inválida.');
}
export const assistApiUrl = configuredUrl.replace(/\/+$/, '');
