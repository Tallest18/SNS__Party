import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, hasAccessToken, setAccessToken } from './api';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe('api client', () => {
  it('concurrent 401s share ONE refresh (rotating refresh tokens must never be presented twice)', async () => {
    setAccessToken('expired');
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return json(200, { accessToken: 'fresh', accessTokenExpiresAt: '', csrfToken: 'c' });
      }
      const auth = new Headers(init?.headers).get('Authorization');
      return auth === 'Bearer fresh'
        ? json(200, { kind: 'user', user: { id: 'u1' } })
        : json(401, { error: { code: 'UNAUTHENTICATED', message: 'expired' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([api.auth.me(), api.auth.me(), api.auth.me()]);
    expect(results.every((r) => r.kind === 'user')).toBe(true);
    expect(refreshCalls).toBe(1);
  });

  it('turns the backend error shape into an ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json(423, {
          error: { code: 'ACCOUNT_LOCKED', message: 'Locked', details: { retryAfterSeconds: 900 } },
        }),
      ),
    );
    const error = await api.auth.login('a@b.co', 'x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('ACCOUNT_LOCKED');
    expect((error as ApiError).details).toEqual({ retryAfterSeconds: 900 });
  });

  it('keeps the access token in memory only after login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json(200, { status: 'OK', accessToken: 'tok', accessTokenExpiresAt: '', csrfToken: 'c', user: {} }),
      ),
    );
    await api.auth.login('a@b.co', 'secret');
    expect(hasAccessToken()).toBe(true);
    expect(typeof localStorage === 'undefined' || localStorage.getItem('accessToken') === null).toBe(true);
  });

  it('a failed refresh signs the user out locally', async () => {
    setAccessToken('expired');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(401, { error: { code: 'UNAUTHENTICATED', message: 'no' } })),
    );
    await expect(api.auth.me()).rejects.toBeInstanceOf(ApiError);
    expect(hasAccessToken()).toBe(false);
  });
});
