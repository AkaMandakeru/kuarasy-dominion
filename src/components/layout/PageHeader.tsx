import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  desc,
  actions,
}: {
  eyebrow?: string;
  title: string;
  desc?: string;
  actions?: ReactNode;
}) {
  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        gap: '1rem',
        flexWrap: 'wrap',
      }}
    >
      <div>
        {eyebrow && (
          <div
            className="k-display"
            style={{
              color: 'var(--color-nebula)',
              fontSize: '0.7rem',
              letterSpacing: '0.3em',
            }}
          >
            {eyebrow}
          </div>
        )}
        <h1
          className="k-display"
          style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', margin: '0.25rem 0 0' }}
        >
          {title}
        </h1>
        {desc && <p className="k-text-muted" style={{ margin: '0.25rem 0 0' }}>{desc}</p>}
      </div>
      {actions}
    </header>
  );
}
