import { getFingerprint } from './fingerprint';
import { env } from './env';

const API_URL = env.apiUrl;

// In-memory CSRF token — populated from X-CSRF-Token response header
let csrfTokenMemory = '';

function getCsrfToken(): string {
  if (csrfTokenMemory) return csrfTokenMemory;
  // Fallback: same-origin cookie (works in local dev)
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function captureCsrfToken(response: Response): void {
  const token = response.headers.get('x-csrf-token');
  if (token) csrfTokenMemory = token;
}

// Fire-and-forget: send a client-side error to the audit log
export function reportClientError(message: string, source?: string, stack?: string) {
  if (typeof window === 'undefined') return;
  const url = window.location.href;
  const csrfForReport = getCsrfToken();
  getFingerprint()
    .then((fingerprint) =>
      fetch(`${API_URL}/api/audit-logs/client-error`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Fingerprint': fingerprint,
          ...(csrfForReport ? { 'X-CSRF-Token': csrfForReport } : {}),
        },
        body: JSON.stringify({
          message: String(message).slice(0, 200),
          source: source?.slice(0, 200),
          stack: stack?.slice(0, 1000),
          url: url?.slice(0, 300),
        }),
      }),
    )
    .catch(() => {
      // Silently ignore — never throw from error reporter
    });
}



// Translate common backend error messages to Bulgarian
const ERROR_MESSAGES_BG: Record<string, string> = {
  'Too Many Requests': 'Твърде много заявки. Моля, изчакайте и опитайте отново.',
  'Unauthorized': 'Неоторизиран достъп. Моля, влезте отново.',
  'Forbidden': 'Нямате права за това действие.',
  'Not Found': 'Ресурсът не е намерен.',
  'Bad Request': 'Невалидна заявка.',
  'Internal server error': 'Вътрешна сървърна грешка. Моля, опитайте по-късно.',
  'Internal Server Error': 'Вътрешна сървърна грешка. Моля, опитайте по-късно.',
  'Conflict': 'Конфликт при обработка на заявката.',
  'Unprocessable Entity': 'Невалидни данни.',
  'Service Unavailable': 'Услугата е временно недостъпна.',
  'Gateway Timeout': 'Времето за отговор изтече.',
  'Invalid credentials': 'Невалидни данни за вход.',
  'Invalid verification code': 'Невалиден код за потвърждение.',
  'Verification code expired': 'Кодът за потвърждение е изтекъл.',
  'User not found': 'Потребителят не е намерен.',
  'Email already exists': 'Този имейл вече е регистриран.',
  'Username already exists': 'Това потребителско име вече е заето.',
  'Account is locked': 'Акаунтът е заключен. Моля, опитайте по-късно.',
  'Session expired': 'Сесията е изтекла. Моля, влезте отново.',
};

function translateErrorMessage(message: string | string[]): string {
  if (Array.isArray(message)) {
    return message.map((m) => ERROR_MESSAGES_BG[m] || m).join('. ');
  }
  return ERROR_MESSAGES_BG[message] || message;
}

export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
}

export class ApiClientError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public error?: string
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

async function getHeaders(customHeaders?: HeadersInit): Promise<Record<string, string>> {
  const fingerprint = await getFingerprint();
  const csrfToken = getCsrfToken();
  return {
    'Content-Type': 'application/json',
    'X-Fingerprint': fingerprint,
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(customHeaders as Record<string, string>),
  };
}

// Track refresh state to prevent concurrent refresh attempts
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function attemptRefresh(): Promise<boolean> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const fingerprint = await getFingerprint();
      const csrfToken = getCsrfToken();
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Fingerprint': fingerprint,
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function handleResponse<T>(response: Response, requestUrl?: string): Promise<T> {
  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      statusCode: response.status,
      message: response.statusText,
    }));
    // Report unexpected server errors to audit
    if (response.status >= 500) {
      reportClientError(
        `API ${response.status}: ${error.message}`,
        requestUrl,
      );
    }
    const translatedMessage = translateErrorMessage(error.message);
    throw new ApiClientError(error.statusCode, translatedMessage, error.error);
  }

  // Handle empty responses
  const text = await response.text();
  if (!text) return {} as T;

  return JSON.parse(text) as T;
}

async function fetchWithRefresh<T>(
  url: string,
  options: RequestInit,
): Promise<T> {
  const response = await fetch(url, options);
  captureCsrfToken(response);

  if (response.status === 401) {
    // Don't retry refresh calls themselves
    if (url.includes('/auth/refresh') || url.includes('/auth/login')) {
      return handleResponse<T>(response, url);
    }

    const refreshed = await attemptRefresh();
    if (refreshed) {
      // Retry the original request with fresh tokens
      const retryResponse = await fetch(url, options);
      return handleResponse<T>(retryResponse, url);
    }
  }

  return handleResponse<T>(response, url);
}

function buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(`${API_URL}/api${endpoint}`);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.append(key, String(value));
      }
    });
  }

  return url.toString();
}

export const apiClient = {
  async get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options || {};
    const url = buildUrl(endpoint, params);
    const headers = await getHeaders(customHeaders);

    return fetchWithRefresh<T>(url, {
      method: 'GET',
      credentials: 'include',
      headers,
      ...fetchOptions,
    });
  },

  async post<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options || {};
    const url = buildUrl(endpoint, params);
    const headers = await getHeaders(customHeaders);

    return fetchWithRefresh<T>(url, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: data ? JSON.stringify(data) : undefined,
      ...fetchOptions,
    });
  },

  async patch<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options || {};
    const url = buildUrl(endpoint, params);
    const headers = await getHeaders(customHeaders);

    return fetchWithRefresh<T>(url, {
      method: 'PATCH',
      credentials: 'include',
      headers,
      body: data ? JSON.stringify(data) : undefined,
      ...fetchOptions,
    });
  },

  async delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options || {};
    const url = buildUrl(endpoint, params);
    const headers = await getHeaders(customHeaders);

    return fetchWithRefresh<T>(url, {
      method: 'DELETE',
      credentials: 'include',
      headers,
      ...fetchOptions,
    });
  },

  async upload<T>(endpoint: string, formData: FormData, options?: RequestOptions): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options || {};
    const url = buildUrl(endpoint, params);
    const fingerprint = await getFingerprint();
    const csrfToken = getCsrfToken();

    return fetchWithRefresh<T>(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Fingerprint': fingerprint,
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...(customHeaders as Record<string, string>),
      },
      body: formData,
      ...fetchOptions,
    });
  },
};
