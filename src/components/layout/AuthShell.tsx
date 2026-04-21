import type { ReactNode } from 'react';
import Link from 'next/link';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div
      className="k-grid-bg"
      style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
    >
      <header style={{ padding: '1.25rem 1.25rem 0' }}>
        <Link href="/" className="k-navbar__brand" style={{ fontSize: '1rem' }}>
          KUARASY<span>::</span>DOMINION
        </Link>
      </header>
      <main
        style={{
          flex: 1,
          display: 'grid',
          placeItems: 'center',
          padding: '1.5rem 1rem',
        }}
      >
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div className="k-panel k-scanline" style={{ padding: '2rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <h1
                className="k-display"
                style={{ fontSize: '1.35rem', margin: 0, color: 'var(--color-white)' }}
              >
                {title}
              </h1>
              {subtitle ? (
                <p className="k-text-muted" style={{ marginTop: 8, fontSize: '0.9rem' }}>
                  {subtitle}
                </p>
              ) : null}
            </div>
            {children}
          </div>
          {footer ? <div style={{ textAlign: 'center', marginTop: '1rem' }}>{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
