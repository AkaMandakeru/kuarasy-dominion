'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth, IS_MOCK_AUTH } from '@/contexts/AuthContext';

const NAV_LINKS = [
  { href: '/profile', label: 'Profile' },
  { href: '/crew', label: 'Crew' },
  { href: '/ship', label: 'Ship' },
  { href: '/navigation', label: 'Nav' },
  { href: '/achievements', label: 'Logs' },
];

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <nav className="k-navbar" role="navigation" aria-label="Primary">
      <div
        className="k-container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
        }}
      >
        <Link
          href={isAuthenticated ? '/profile' : '/'}
          className="k-navbar__brand"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <span>KUARASY<span>::</span>DOMINION</span>
          {IS_MOCK_AUTH && (
            <span
              title="Mock auth is on — no backend calls. Set NEXT_PUBLIC_MOCK_AUTH=false to disable."
              style={{
                fontSize: '0.55rem',
                letterSpacing: '0.2em',
                padding: '0.15rem 0.4rem',
                borderRadius: 999,
                border: '1px solid var(--color-solar)',
                color: 'var(--color-solar)',
                background: 'rgba(255,159,28,0.1)',
                textShadow: 'none',
              }}
            >
              MOCK
            </span>
          )}
        </Link>

        <button
          type="button"
          className="k-btn k-btn--ghost is-hidden-tablet"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          style={{ padding: '0.5rem 0.75rem' }}
        >
          {open ? '✕' : '☰'}
        </button>

        <div
          className={`k-navbar__links ${open ? 'is-block' : 'is-hidden-mobile'}`}
          style={{
            display: open ? 'flex' : undefined,
            flexDirection: open ? 'column' : undefined,
            position: open ? 'absolute' : undefined,
            top: open ? '100%' : undefined,
            left: open ? 0 : undefined,
            right: open ? 0 : undefined,
            background: open ? 'rgba(5,7,10,0.96)' : undefined,
            padding: open ? '1rem' : undefined,
            borderBottom: open ? '1px solid rgba(0,194,255,0.25)' : undefined,
            gap: '0.25rem',
          }}
        >
          {isAuthenticated ? (
            <>
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={pathname.startsWith(l.href) ? 'is-active' : ''}
                  onClick={() => setOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0 0.75rem',
                  color: 'var(--color-muted)',
                  fontSize: '0.8rem',
                }}
              >
                <span className="k-text-plasma">●</span>
                {user?.username}
              </span>
              <button
                type="button"
                className="k-btn k-btn--ghost"
                onClick={handleLogout}
                style={{ padding: '0.4rem 0.9rem', fontSize: '0.75rem' }}
              >
                Eject
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={pathname === '/login' ? 'is-active' : ''}
                onClick={() => setOpen(false)}
              >
                Login
              </Link>
              <Link
                href="/register"
                className={pathname === '/register' ? 'is-active' : ''}
                onClick={() => setOpen(false)}
              >
                Enlist
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
