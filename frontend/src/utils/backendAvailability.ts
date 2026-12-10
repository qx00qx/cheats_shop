export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackendUnavailableError";
  }
}

export class BackendResponseError extends Error {
  constructor(public readonly status: number) {
    super(`Backend request failed with status ${status}`);
    this.name = "BackendResponseError";
  }
}

function isProxyUnavailablePayload(value: unknown): boolean {
  return typeof value === "string"
    && /proxy error|econnrefused|connect.{0,30}refused/i.test(value);
}

export async function fetchBackendJson<T>(path: string): Promise<T> {
  const response = await fetch(path);

  if (
    response.status >= 502
    || (response.status === 500 && isProxyUnavailablePayload(await response.clone().text()))
  ) {
    throw new BackendUnavailableError(`Backend returned HTTP ${response.status}`);
  }
  if (!response.ok) {
    throw new BackendResponseError(response.status);
  }

  return response.json() as Promise<T>;
}

export function isBackendUnavailable(error: unknown): boolean {
  if (error instanceof BackendUnavailableError || error instanceof TypeError) {
    return true;
  }

  if (
    typeof error !== "object"
    || error === null
    || !("isAxiosError" in error)
    || error.isAxiosError !== true
  ) {
    return false;
  }

  if (!("response" in error) || !error.response) {
    return "code" in error && error.code === "ERR_NETWORK";
  }

  if (typeof error.response !== "object" || error.response === null) {
    return false;
  }

  if (!("status" in error.response) || typeof error.response.status !== "number") {
    return false;
  }

  if (error.response.status >= 502) return true;
  return error.response.status === 500
    && "data" in error.response
    && isProxyUnavailablePayload(error.response.data);
}
