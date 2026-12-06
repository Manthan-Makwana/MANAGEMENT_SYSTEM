import type { ApiErrorPayload, ApiResponse } from '@/types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: { field: string; message: string }[];

  constructor(
    message: string,
    status: number,
    code?: string,
    errors?: { field: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setOnUnauthorized(cb: (() => void) | null): void {
  onUnauthorizedCallback = cb;
}

function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('usernex_csrf='));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const csrf = getCsrfTokenFromCookie();
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'UserNex',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
      });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const json = (await res.json()) as ApiResponse<{ accessToken: string }>;
      const newToken = json.data?.accessToken || null;
      setAccessToken(newToken);
      return newToken;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
  headers?: Record<string, string>;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const full = `${API_BASE_URL}${normalizedPath}`;
  if (!params) return full;

  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `${full}?${qs}` : full;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const {
    method = 'GET',
    body,
    params,
    signal,
    skipAuthRefresh = false,
    headers = {},
  } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const csrf = getCsrfTokenFromCookie();

  const buildHeaders = (): Record<string, string> => ({
    'X-Requested-With': 'UserNex',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...headers,
  });

  const url = buildUrl(path, params);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: buildHeaders(),
      signal,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the UserNex API server. Verify the backend server is running and reachable.',
      503,
      'SERVICE_UNREACHABLE',
    );
  }

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await fetch(url, {
        method,
        credentials: 'include',
        headers: buildHeaders(),
        signal,
        body:
          body === undefined
            ? undefined
            : isFormData
              ? body
              : JSON.stringify(body),
      });
    } else if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  if (response.status === 204) {
    return { success: true, data: undefined as T };
  }

  const text = await response.text();
  let parsed: ApiResponse<T> | ApiErrorPayload | null = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errPayload = parsed as ApiErrorPayload | null;
    throw new ApiError(
      errPayload?.message || `Request failed with status ${response.status}`,
      response.status,
      errPayload?.code,
      errPayload?.errors,
    );
  }

  if (!parsed) {
    throw new ApiError('Invalid JSON response from server', response.status);
  }

  return parsed as ApiResponse<T>;
}

export async function apiDownloadBlob(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): Promise<Blob> {
  const url = buildUrl(path, params);
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'UserNex',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });

  if (!res.ok) {
    let msg = `Export failed (${res.status})`;
    try {
      const json = (await res.json()) as ApiErrorPayload;
      if (json.message) msg = json.message;
    } catch {
      // ignore
    }
    throw new ApiError(msg, res.status);
  }

  return res.blob();
}

export { API_BASE_URL };
