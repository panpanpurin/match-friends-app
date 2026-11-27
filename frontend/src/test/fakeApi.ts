import { vi } from 'vitest';
import type { Me } from '../api/types';

type Reply = [status: number, body?: unknown];
type Handler = (request: { body: unknown; url: URL }) => Reply;

export interface RecordedCall {
  route: string;
  body: unknown;
}

/** Replaces fetch with handlers keyed by "METHOD /path". Unknown routes fail the test. */
export function fakeApi(handlers: Record<string, Handler>): RecordedCall[] {
  const calls: RecordedCall[] = [];
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname}`;
    const text = await request.text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    calls.push({ route, body });
    const handler = handlers[route];
    if (!handler) throw new Error(`Unexpected request: ${route}`);
    const [status, reply] = handler({ body, url });
    return reply === undefined
      ? new Response(null, { status, headers: { 'content-length': '0' } })
      : Response.json(reply, { status });
  });
  return calls;
}

export const unauthenticated: Reply = [401, { code: 'not_authenticated', message: '' }];

export function makeMe(overrides: Partial<Me> = {}): Me {
  return {
    id: 1,
    username: 'carol',
    is_admin: false,
    two_factor_enabled: false,
    recovery_codes_left: 0,
    preferences: [],
    friends: [],
    blocked: [],
    groups: [],
    ...overrides,
  };
}
