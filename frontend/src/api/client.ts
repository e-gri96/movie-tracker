export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiError = Error & {
  status?: number;
  data?: unknown;
};

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const buildApiUrl = (path: string) => {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
};

const readResponseData = async <T>(response: Response): Promise<T> => {
  const text = await response.text();
  if (!text) return undefined as T;

  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
};

const buildRequestHeaders = (customHeaders: Record<string, string> = {}, body?: unknown) => {
  const headers = new Headers(customHeaders);
  const token = localStorage.getItem('token');

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  return headers;
};

const performFetch = async (
  path: string,
  method: ApiMethod,
  body?: unknown,
  customHeaders: Record<string, string> = {},
): Promise<Response> => {
  const response = await fetch(buildApiUrl(path), {
    method,
    headers: buildRequestHeaders(customHeaders, body),
    body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
  });

  if (!response.ok) {
    const data = await readResponseData<unknown>(response);
    const error = new Error(
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error?: string }).error)
        : 'Ошибка запроса к API',
    ) as ApiError;

    error.status = response.status;
    error.data = data;
    throw error;
  }

  return response;
};

export const request = async <T>(
  path: string,
  method: ApiMethod = 'GET',
  body?: unknown,
  customHeaders: Record<string, string> = {},
): Promise<T> => {
  const response = await performFetch(path, method, body, customHeaders);
  return readResponseData<T>(response);
};

export const streamRequest = (
  path: string,
  method: ApiMethod = 'POST',
  body?: unknown,
  customHeaders: Record<string, string> = {},
): Promise<Response> => performFetch(path, method, body, customHeaders);

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) => request<T>(path, 'GET', undefined, headers),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) => request<T>(path, 'POST', body, headers),
  put: <T>(path: string, body?: unknown, headers?: Record<string, string>) => request<T>(path, 'PUT', body, headers),
  patch: <T>(path: string, body?: unknown, headers?: Record<string, string>) => request<T>(path, 'PATCH', body, headers),
  delete: <T>(path: string, headers?: Record<string, string>) => request<T>(path, 'DELETE', undefined, headers),
};
