import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  errors: { field: string; message: string }[];
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

/*
 * Silent refresh: on a 401 (expired access token) exchange the httpOnly
 * refresh cookie for a fresh pair — single-flighted so parallel queries
 * trigger one refresh — then retry the original request exactly once.
 * Auth endpoints themselves are excluded to avoid refresh loops.
 */
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<unknown> | null = null;

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = api
      .post('/auth/refresh')
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/refresh'];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    const url = original?.url ?? '';
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.includes(path));

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      isAuthEndpoint
    ) {
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      await refreshSession();
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
    return api(original);
  },
);

/** Extract the server's `{ success:false, message, errors }` message. */
export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiErrorBody | undefined;
    if (body?.message) return body.message;
    if (!error.response) {
      return 'Cannot reach the server. Please make sure the backend is running on port 5000, then try again.';
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Unwrap the standard `{ success, message, data }` envelope. */
export async function unwrap<T>(promise: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const { data } = await promise;
  return data.data;
}

export default api;
