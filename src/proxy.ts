/**
 * UX only: sends visitors with no SNS session cookie to the staff sign-in page before the admin
 * app loads. It is NOT the security boundary: the API checks the token and role on every request,
 * and the admin shell re-checks the session (SECURITY.md, Phase 2).
 */
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_ADMIN_PATHS = ['/admin/login', '/admin/invite/'];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();
  if (request.cookies.has('sns_csrf')) return NextResponse.next();

  const login = new URL('/admin/login', request.url);
  login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/admin/:path*', '/scan/:path*'],
};
