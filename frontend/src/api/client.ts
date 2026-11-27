import createClient from 'openapi-fetch';
import { ApiError, codeFromBody } from './errors';
import type { paths } from './schema';

/** The only place that talks HTTP. Types come from the backend: `npm run api:types`. */
export const api = createClient<paths>({
  baseUrl: typeof window === 'undefined' ? '' : window.location.origin,
  // Looked up per call so tests can replace the global.
  fetch: (request) => globalThis.fetch(request),
});

interface Result<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Returns the response body, or throws an ApiError with the backend error code. */
export async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  let result: Result<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError('network', 0);
  }
  if (!result.response.ok) {
    throw new ApiError(codeFromBody(result.error, result.response.status), result.response.status);
  }
  return result.data as T;
}
