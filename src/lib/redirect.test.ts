import { describe, expect, it } from 'vitest';
import { safeAccountRedirect, safeAdminRedirect } from './redirect';

describe('safeAdminRedirect (no open redirects after sign-in)', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/events/123', '/admin/events/123'],
    ['/admin/settings?tab=brand', '/admin/settings?tab=brand'],
    ['/scan', '/scan'],
    ['/scan?event=abc', '/scan?event=abc'],
  ])('allows %s', (input, expected) => {
    expect(safeAdminRedirect(input)).toBe(expected);
  });

  it.each([
    undefined,
    '',
    'https://evil.example/admin',
    '//evil.example/admin',
    '/\\evil.example',
    '/admin\\..\\evil',
    '/adminx/../../evil',
    '/admin/../e/party',
    '/admin/login?next=/admin',
    '/e/sns-party',
    'javascript:alert(1)',
    '/admin\n/evil',
    '/adminx',
    '/scanner-evil',
    '/scan/../e/party',
    '/account/tickets',
  ])('falls back to /admin for %s', (input) => {
    expect(safeAdminRedirect(input)).toBe('/admin');
  });

  it('takes the first value of a repeated query parameter', () => {
    expect(safeAdminRedirect(['/admin/events/1', 'https://evil.example'])).toBe('/admin/events/1');
  });
});

describe('safeAccountRedirect', () => {
  it('only returns to attendee pages', () => {
    expect(safeAccountRedirect('/account/tickets?x=1')).toBe('/account/tickets?x=1');
    expect(safeAccountRedirect('/admin')).toBe('/account/tickets');
    expect(safeAccountRedirect('https://evil.example/account')).toBe('/account/tickets');
    expect(safeAccountRedirect('//evil.example/account')).toBe('/account/tickets');
    expect(safeAccountRedirect('/account/login')).toBe('/account/tickets');
    expect(safeAccountRedirect(null)).toBe('/account/tickets');
  });

  it('goes back to a gallery or a checkout, and nowhere else', () => {
    expect(safeAccountRedirect('/gallery/sns-wet-and-wild?mine=1')).toBe('/gallery/sns-wet-and-wild?mine=1');
    expect(safeAccountRedirect('/e/sns-party/checkout?tier=1')).toBe('/e/sns-party/checkout?tier=1');
    for (const bad of ['/galleryx', '/evil', '/e/../admin', '/gallery//../../admin', '//gallery/x']) {
      expect(safeAccountRedirect(bad)).toBe('/account/tickets');
    }
  });
});
