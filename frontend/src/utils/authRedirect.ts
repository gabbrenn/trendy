import type { UserRole } from '../types/auth';

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'PLATFORM_ADMIN':
      return '/admin';
    case 'INDEPENDENT_SELLER':
      return '/seller';
    case 'CUSTOMER':
    default:
      return '/account';
  }
}

export function resolvePostLoginRedirect(
  role: UserRole,
  fromPathname?: string | null,
): string {
  const fallback = getDefaultRouteForRole(role);
  if (!fromPathname || fromPathname === '/login' || fromPathname === '/register') {
    return fallback;
  }

  if (fromPathname.startsWith('/admin') && role !== 'PLATFORM_ADMIN') {
    return fallback;
  }
  if (fromPathname.startsWith('/seller') && role !== 'INDEPENDENT_SELLER') {
    return fallback;
  }

  return fromPathname;
}
