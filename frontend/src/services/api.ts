const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api';

export function resolveApiAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export class ApiError extends Error {
  readonly status: number;
  readonly statusCode: number;
  readonly errors?: string[];

  constructor(message: string, statusCode: number, errors?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = statusCode;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

interface ApiSuccessEnvelope<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

interface ApiErrorEnvelope {
  success: false;
  statusCode?: number;
  message?: string | string[];
  errors?: string[];
}

interface RequestOptions extends RequestInit {
  accessToken?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { accessToken, headers, body: requestBody, ...rest } = options;
  const url = `${API_BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const isFormData = typeof FormData !== 'undefined' && requestBody instanceof FormData;

  const response = await fetch(url, {
    ...rest,
    body: requestBody,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let statusCode = response.status;
    let errors: string[] | undefined;

    try {
      const body = (await response.json()) as ApiErrorEnvelope;
      if (typeof body.statusCode === 'number') {
        statusCode = body.statusCode;
      }
      if (Array.isArray(body.errors) && body.errors.length > 0) {
        errors = body.errors;
      }
      if (Array.isArray(body.message) && body.message.length > 0) {
        message = body.message[0];
        errors = errors ?? body.message;
      } else if (typeof body.message === 'string' && body.message) {
        message = body.message;
      }
    } catch {
      // Ignore non-JSON error responses
    }

    throw new ApiError(errors && errors.length > 0 && message === 'Validation failed' ? errors[0] : message, statusCode, errors);
  }

  const body = (await response.json()) as ApiSuccessEnvelope<T> | T;
  if (
    typeof body === 'object' &&
    body !== null &&
    'success' in body &&
    (body as ApiSuccessEnvelope<T>).success === true &&
    'data' in body
  ) {
    const envelope = body as ApiSuccessEnvelope<T>;
    return (envelope.data === null ? { message: envelope.message } : envelope.data) as T;
  }

  return body as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
    }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'DELETE' }),
  checkHealth: () => request<{ status: string }>('/health', { method: 'GET' }),
};
