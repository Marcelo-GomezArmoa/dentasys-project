const TOKEN_STORAGE_KEY = 'dentasys_token';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const API_BASE_URL = configuredApiUrl
  ? `${configuredApiUrl.replace(/\/api$/, '')}/api`
  : '/api';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

let onUnauthorizedCallback: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const normalizedPath = `/${path.replace(/^\/+/, "")}`.replace(
    /^\/api(?=\/|\?|#|$)/,
    "",
  );

  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  let parsedBody: unknown;

  if (contentType.includes("application/json")) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  } else {
    const text = await response.text().catch(() => "");
    parsedBody = text ? { message: text } : null;
  }

  if (!response.ok) {
    const message =
      typeof parsedBody === "object" &&
      parsedBody !== null &&
      "message" in parsedBody &&
      typeof (parsedBody as { message?: unknown }).message === "string"
        ? (parsedBody as { message: string }).message
        : `Error HTTP ${response.status}`;

    // En este backend, token inválido o vencido puede responder 401 o 403
    if (
      response.status === 401 ||
      (response.status === 403 && message.toLowerCase().includes("token"))
    ) {
      setStoredToken(null);
      onUnauthorizedCallback?.();
    }

    throw new ApiError(response.status, message);
  }

  return parsedBody as T;
}

export interface HealthCheckResponse {
  status: string;
  service: string;
}

export async function checkApiHealth(
  timeoutMs = 60000,
): Promise<HealthCheckResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(response.status, `Error HTTP ${response.status}`);
    }

    return (await response.json()) as HealthCheckResponse;
  } finally {
    window.clearTimeout(timeoutId);
  }
}