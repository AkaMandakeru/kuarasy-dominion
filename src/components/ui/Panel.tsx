import type { HTMLAttributes, ReactNode } from 'react';

type Accent = 'plasma' | 'orange' | 'blue';

export interface PanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  accent?: Accent;
  /** Visible panel heading. Unlike the native `title` DOM attr, this accepts React nodes. */
  title?: ReactNode;
  actions?: ReactNode;
  scanline?: boolean;
}

const accentClass: Record<Accent, string> = {
  plasma: '',
  orange: 'k-panel--accent-orange',
  blue: 'k-panel--accent-blue',
};

export function Panel({
  accent = 'plasma',
  title,
  actions,
  scanline,
  className = '',
  children,
  ...rest
}: PanelProps) {
  const classes = ['k-panel', accentClass[accent], scanline ? 'k-scanline' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} {...rest}>
      {(title || actions) && (
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          {title ? <h3 className="k-display" style={{ fontSize: '1rem', margin: 0 }}>{title}</h3> : <span />}
          {actions ? <div>{actions}</div> : null}
        </header>
      )}
      {children}
    </div>
  );
}
