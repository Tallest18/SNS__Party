/**
 * Where to go after signing in. Only our own pages in the right area are allowed, so a crafted
 * link like /admin/login?next=https://evil.example can't bounce someone to a fake site (open redirect).
 */
type Area = '/admin' | '/account' | '/scan' | '/gallery' | '/e';

function inArea(path: string, area: Area): boolean {
  return path === area || path.startsWith(`${area}/`) || path.startsWith(`${area}?`);
}

function safeRedirect(next: string | string[] | null | undefined, areas: Area[], fallback: string): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value) return fallback;
  const area = areas.find((a) => inArea(value, a));
  if (!area) return fallback;
  if (value.startsWith('//') || value.includes('\\') || /[\u0000-\u001f]/.test(value)) return fallback;
  if (value.startsWith(`${area}/login`)) return fallback;
  try {
    const url = new URL(value, 'https://sns.invalid');
    if (url.origin !== 'https://sns.invalid' || !inArea(url.pathname, area)) return fallback;
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}

/** Staff sign-in: back to the dashboard or the door scanner. */
export function safeAdminRedirect(next: string | string[] | null | undefined, fallback = '/admin'): string {
  return safeRedirect(next, ['/admin', '/scan'], fallback);
}

/** Guest pages: the account area, a photo gallery ("my photos") or a checkout (member price). */
export function safeAccountRedirect(
  next: string | string[] | null | undefined,
  fallback = '/account/tickets',
): string {
  return safeRedirect(next, ['/account', '/gallery', '/e'], fallback);
}
