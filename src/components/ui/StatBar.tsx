type Kind = 'hp' | 'shield' | 'xp';

export interface StatBarProps {
  value: number;
  max: number;
  kind?: Kind;
  label?: string;
  showNumbers?: boolean;
}

const kindClass: Record<Kind, string> = {
  hp: 'k-bar--hp',
  shield: 'k-bar--shield',
  xp: '',
};

export function StatBar({ value, max, kind = 'hp', label, showNumbers = true }: StatBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ width: '100%' }}>
      {(label || showNumbers) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.72rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--color-muted)',
            marginBottom: 4,
            fontFamily: 'var(--font-display)',
          }}
        >
          <span>{label}</span>
          {showNumbers ? <span className="k-mono">{value} / {max}</span> : null}
        </div>
      )}
      <div className={`k-bar ${kindClass[kind]}`}>
        <div className="k-bar__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
