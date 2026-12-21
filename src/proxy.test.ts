import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config, proxy } from './proxy';

const visit = (path: string, cookie?: string) =>
  proxy(
    new NextRequest(new URL(path, 'http://localhost:3000'), cookie ? { headers: { cookie } } : undefined),
  );

describe('proxy (admin UX redirect; the API is the real guard)', () => {
  it('sends visitors without a session cookie to the sign-in page, remembering where they were going', () => {
    const res = visit('/admin/events/123?tab=tiers');
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/admin/login');
    expect(location.searchParams.get('next')).toBe('/admin/events/123?tab=tiers');
  });

  it('lets signed-in staff through', () => {
    expect(visit('/admin', 'sns_csrf=abc').headers.get('location')).toBeNull();
  });

  it('never blocks the sign-in and invite pages', () => {
    expect(visit('/admin/login').headers.get('location')).toBeNull();
    expect(visit('/admin/invite/some-token').headers.get('location')).toBeNull();
  });

  it('only runs on admin and scanner routes', () => {
    expect(config.matcher).toEqual(['/admin/:path*', '/scan/:path*']);
  });
});
