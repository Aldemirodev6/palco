import axios from 'axios';

// O access token vive só em memória (nunca em localStorage). A sessão persiste
// pelo cookie httpOnly de refresh, que o servidor rotaciona a cada utilização.
let accessToken = null;
let refreshPromise = null;
let onAuthLost = () => {};

export const setAccessToken = (token) => {
  accessToken = token;
};
export const setOnAuthLost = (fn) => {
  onAuthLost = fn;
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

/** Renova o access token. Pedidos simultâneos partilham o mesmo refresh (evita rotação dupla). */
export function refreshAccessToken() {
  refreshPromise ??= axios
    .post(`${api.defaults.baseURL}/auth/refresh`, null, { withCredentials: true })
    .then((res) => {
      accessToken = res.data.accessToken;
      return accessToken;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

const NO_RETRY = ['/auth/login', '/auth/register', '/auth/refresh'];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config && !config._retried && !NO_RETRY.includes(config.url)) {
      config._retried = true;
      try {
        const token = await refreshAccessToken();
        config.headers.Authorization = `Bearer ${token}`;
        return api(config);
      } catch {
        accessToken = null;
        onAuthLost();
      }
    }
    return Promise.reject(error);
  },
);

/** Mensagem legível para o utilizador a partir de um erro do Axios. */
export function getErrorMessage(err, fallback = 'Ocorreu um erro. Tente novamente.') {
  if (!err?.response) return err?.request ? 'Sem ligação ao servidor. Verifique a sua internet.' : fallback;
  const apiError = err.response.data?.error;
  const detail = apiError?.details?.[0]?.message;
  if (err.response.status === 429) return apiError?.message ?? 'Demasiadas tentativas. Tente mais tarde.';
  return detail ? `${apiError.message}: ${detail}` : (apiError?.message ?? fallback);
}
