/**
 * HTTP client for the FastAPI backend.
 * All requests go through the Vite proxy (same origin), so CORS is never
 * involved. The backend is never modified by this frontend.
 */

const BASE_URL: string = '/api';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function parseError(response: Response): Promise<never> {
  let detail = `Request failed with status ${response.status}`;
  try {
    const body = await response.json();
    if (body && typeof body.detail === 'string') detail = body.detail;
  } catch {
    /* response had no JSON body */
  }
  throw new ApiError(response.status, detail);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 120_000,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(0, 'The request timed out.');
    }
    throw new ApiError(0, 'Could not reach the backend. Is it running on port 8000?');
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) await parseError(response);
  return (await response.json()) as T;
}

export function apiGet<T>(path: string, timeoutMs?: number): Promise<T> {
  return apiFetch<T>(path, { method: 'GET' }, timeoutMs);
}

export function apiPost<T>(path: string, body?: unknown, timeoutMs?: number): Promise<T> {
  return apiFetch<T>(
    path,
    {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    timeoutMs,
  );
}

export function apiPostForm<T>(path: string, form: FormData, timeoutMs?: number): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: form }, timeoutMs);
}

/** Download a file produced by the exports API and trigger a browser save. */
export async function apiDownload(downloadUrl: string, filename: string): Promise<void> {
  const response = await fetch(downloadUrl);
  if (!response.ok) await parseError(response);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}


export function apiDelete<T>(path: string, timeoutMs?: number): Promise<T> {
  return apiFetch<T>(path, { method: 'DELETE' }, timeoutMs);
}
