import { describe, expect, it } from 'vitest';
import { isActive, navFor } from './admin-nav';

const labels = (user: Parameters<typeof navFor>[0]) =>
  navFor(user).flatMap((group) => group.items.map((item) => item.label));

describe('admin menu', () => {
  it('shows only what the person may use, without empty groups', () => {
    const user = { role: 'ADMIN' as const, permissions: ['events:read', 'orders:read'] };
    expect(labels(user)).toEqual(['Events', 'Orders']);
    expect(navFor(user)).toHaveLength(1);
  });

  it('starts with the overview, and keeps staff accounts for the Owner', () => {
    const admin = { role: 'ADMIN' as const, permissions: ['analytics:read', 'events:read', 'audit:read'] };
    expect(labels(admin)).toEqual(['Overview', 'Compare editions', 'Events', 'Activity']);
    const owner = { role: 'OWNER' as const, permissions: [...admin.permissions, 'staff:manage'] };
    expect(labels(owner)).toContain('Staff');
  });

  it('gives promoters their own sales and nothing else', () => {
    expect(labels({ role: 'PROMOTER', permissions: ['promoter:self', 'events:read'] })).toEqual(['My sales']);
  });

  it('marks the section of a page below it, but not a page that only starts the same', () => {
    expect(isActive('/admin/events/123', '/admin/events')).toBe(true);
    expect(isActive('/admin/events', '/admin')).toBe(false);
    expect(isActive('/admin', '/admin')).toBe(true);
    expect(isActive('/admin/eventsx', '/admin/events')).toBe(false);
  });
});
