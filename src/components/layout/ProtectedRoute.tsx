'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { NavBar } from './NavBar';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, loading, router]);

  if (loading || !isAuthenticated) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--color-muted)',
          fontFamily: 'var(--font-display)',
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
        }}
      >
        <span className="k-pulse">Establishing uplink…</span>
      </div>
    );
  }

  return (
    <>
      <NavBar />
      <main className="k-container k-grid-bg" style={{ padding: '1.5rem 1rem 4rem' }}>
        {children}
      </main>
    </>
  );
}
