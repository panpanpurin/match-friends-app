import { describe, expect, test } from 'vitest';
import { errorMessage } from '../i18n/errorMessage';
import { unwrap } from './client';
import { ApiError, codeFromBody, isDenied } from './errors';

function result(status: number, data?: unknown, error?: unknown) {
  return Promise.resolve({ data, error, response: new Response(null, { status }) });
}

describe('unwrap', () => {
  test('returns the body of a successful response', async () => {
    await expect(unwrap(result(200, { id: 1 }))).resolves.toEqual({ id: 1 });
  });

  test('throws the error code the backend sent', async () => {
    const error = await unwrap(result(409, undefined, { code: 'username_taken' })).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'username_taken', status: 409 });
  });

  test('turns a failed connection into a network error', async () => {
    const error = await unwrap(Promise.reject(new TypeError('Failed to fetch'))).catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ code: 'network', status: 0 });
  });
});

describe('codeFromBody', () => {
  test('uses the code in the body', () => {
    expect(codeFromBody({ code: 'not_found', message: 'x' }, 404)).toBe('not_found');
  });

  test('names validation errors that have no code', () => {
    expect(codeFromBody({ detail: [] }, 422)).toBe('invalid_data');
  });

  test('falls back to unknown for anything else', () => {
    expect(codeFromBody('Bad gateway', 502)).toBe('unknown');
    expect(codeFromBody(null, 500)).toBe('unknown');
    expect(codeFromBody({ code: 42 }, 400)).toBe('unknown');
  });
});

test('only forbidden and missing resources count as denied', () => {
  expect(isDenied(new ApiError('forbidden', 403))).toBe(true);
  expect(isDenied(new ApiError('not_found', 404))).toBe(true);
  expect(isDenied(new ApiError('unknown', 500))).toBe(false);
  expect(isDenied(new Error('boom'))).toBe(false);
});

describe('errorMessage', () => {
  test('translates known codes', () => {
    expect(errorMessage(new ApiError('network', 0))).toBe(
      'Could not reach the server. Check your connection.',
    );
  });

  test('falls back to a generic message for unknown codes and other errors', () => {
    expect(errorMessage(new ApiError('brand_new_code', 400))).toBe(
      'Something went wrong. Try again.',
    );
    expect(errorMessage(new Error('boom'))).toBe('Something went wrong. Try again.');
  });
});
