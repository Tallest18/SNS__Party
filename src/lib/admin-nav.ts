/** The admin menu. Only what the person may use is shown; the API checks every request anyway. */
import type { StaffUser } from '@/types/api';

export interface NavItem {
  href: string;
  label: string;
  permission: string;
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const PROMOTER_HOME = '/admin/promoter';

const GROUPS: NavGroup[] = [
  {
    title: 'Dashboard',
    items: [
      { href: '/admin', label: 'Overview', permission: 'analytics:read' },
      { href: '/admin/analytics', label: 'Compare editions', permission: 'analytics:read' },
    ],
  },
  {
    title: 'Parties',
    items: [
      { href: '/admin/events', label: 'Events', permission: 'events:read' },
      { href: '/admin/orders', label: 'Orders', permission: 'orders:read' },
      { href: '/admin/gallery', label: 'Gallery', permission: 'gallery:manage' },
      { href: '/admin/feedback', label: 'Feedback', permission: 'gallery:manage' },
    ],
  },
  {
    title: 'People',
    items: [
      { href: '/admin/audience', label: 'Audience', permission: 'audience:read' },
      { href: '/admin/broadcasts', label: 'Broadcasts', permission: 'broadcasts:send' },
      { href: '/admin/promo-codes', label: 'Promo codes', permission: 'promo:manage' },
      { href: '/admin/referrals', label: 'Referrals', permission: 'referrals:manage' },
      { href: '/admin/loyalty', label: 'Loyalty', permission: 'loyalty:manage' },
      { href: '/admin/enquiries', label: 'Enquiries', permission: 'enquiries:manage' },
    ],
  },
  {
    title: 'Setup',
    items: [
      { href: '/admin/settings', label: 'Settings', permission: 'settings:write' },
      { href: '/admin/staff', label: 'Staff', permission: 'staff:manage' },
      { href: '/admin/activity', label: 'Activity', permission: 'audit:read' },
    ],
  },
];

export function navFor(user: Pick<StaffUser, 'role' | 'permissions'>): NavGroup[] {
  if (user.role === 'PROMOTER') {
    return [
      { title: 'My sales', items: [{ href: PROMOTER_HOME, label: 'My sales', permission: 'promoter:self' }] },
    ];
  }
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => user.permissions.includes(item.permission)),
  })).filter((group) => group.items.length > 0);
}

/** `/admin` is only itself; every other item also covers the pages below it. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));
}
