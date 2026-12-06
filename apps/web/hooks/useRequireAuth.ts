'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';

class AuthCheckError extends Error {
  constructor(public status: number) {
    super(status === 401 || status === 403 ? 'Unauthorized' : `Auth check failed (${status})`);
  }
}

const fetcher = (url: string) =>
  fetch(url, { credentials: 'include' }).then(async (r) => {
    if (!r.ok) throw new AuthCheckError(r.status);
    return r.json();
  });

// Only a real "not signed in" answer should send someone to the login page.
// A 5xx or network blip (e.g. the database waking up) is retried instead;
// previously any failure logged everyone out.
const isAuthError = (e: unknown) => e instanceof AuthCheckError && (e.status === 401 || e.status === 403);

/**
 * useRequireAuth — redirects to /auth/login if not authenticated.
 * Optional `role` check: if the user's role doesn't match, redirects to their dashboard.
 */
export function useRequireAuth(role?: 'farmer' | 'supplier' | 'admin') {
  const router = useRouter();
  const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

  const { data, error, isLoading } = useSWR(`${API}/auth/me`, fetcher, {
    revalidateOnFocus: false,
    onErrorRetry: (err, _key, _config, revalidate, { retryCount }) => {
      if (isAuthError(err) || retryCount >= 8) return;
      setTimeout(() => revalidate({ retryCount }), Math.min(1000 * 2 ** retryCount, 15_000));
    },
  });
  const unavailable = !!error && !isAuthError(error) && !data;

  useEffect(() => {
    if (isLoading || unavailable) return;

    if (error || !data?.data) {
      router.replace('/auth/login');
      return;
    }

    if (role && data.data.role !== role) {
      const dashMap: Record<string, string> = {
        farmer: '/dashboard/farmer',
        supplier: '/dashboard/supplier',
        admin: '/dashboard/admin',
      };
      router.replace(dashMap[data.data.role] ?? '/auth/login');
    }
  }, [data, error, isLoading, unavailable, role, router]);

  return {
    user: data?.data ?? null,
    // Keep pages on their loading state while the auth check is being retried
    isLoading: isLoading || unavailable,
    isAuthenticated: !!data?.data && !error,
  };
}
