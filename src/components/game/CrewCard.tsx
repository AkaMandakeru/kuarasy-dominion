import type { ReactNode } from 'react';
import type { CrewMember } from '@/types/domain';
import { RarityBadge, rarityClass } from '@/components/ui/RarityBadge';

const ROLE_ICON: Record<string, string> = {
  captain: '🎖️',
  gunner: '🔫',
  engineer: '🛠️',
  medic: '💊',
  pilot: '🕹️',
  scout: '🔭',
};

export interface CrewCardProps {
  member: CrewMember;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  footer?: ReactNode;
}

export function CrewCard({ member, selected, disabled, onClick, footer }: CrewCardProps) {
  const clickable = Boolean(onClick);
  const baseStyle: React.CSSProperties = {
    padding: '0.85rem',
    textAlign: 'left',
    width: '100%',
    cursor: clickable ? 'pointer' : 'default',
    opacity: disabled ? 0.5 : 1,
    border: `1px solid ${selected ? 'var(--rarity)' : 'rgba(0,194,255,0.18)'}`,
    boxShadow: selected ? '0 0 18px var(--rarity)' : undefined,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    background: 'linear-gradient(180deg, rgba(15,22,34,0.95), rgba(5,7,10,0.92))',
  };

  const body = <CardBody member={member} footer={footer} />;

  if (clickable) {
    return (
      <button
        type="button"
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        aria-pressed={selected}
        className={`k-panel ${rarityClass(member.rarity)}`}
        style={baseStyle}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={`k-panel ${rarityClass(member.rarity)}`} style={baseStyle}>
      {body}
    </div>
  );
}

function CardBody({ member, footer }: { member: CrewMember; footer?: ReactNode }) {
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <RarityBadge rarity={member.rarity} />
        {member.count > 1 && (
          <span
            className="k-mono"
            style={{
              fontSize: '0.7rem',
              background: 'rgba(0,0,0,0.45)',
              padding: '0.1rem 0.5rem',
              borderRadius: 999,
              color: 'var(--color-solar)',
              border: '1px solid rgba(255,159,28,0.4)',
            }}
          >
            ×{member.count}
          </span>
        )}
      </div>

      <div
        style={{
          aspectRatio: '1 / 1',
          display: 'grid',
          placeItems: 'center',
          fontSize: '2.8rem',
          borderRadius: 'var(--radius-sm)',
          background: 'radial-gradient(circle, rgba(0,194,255,0.15), transparent 65%)',
          border: '1px dashed rgba(0,194,255,0.25)',
        }}
        aria-hidden
      >
        {ROLE_ICON[member.role] ?? '👤'}
      </div>

      <div>
        <div
          className="k-display"
          style={{ fontSize: '0.95rem', color: 'var(--color-white)' }}
          title={member.name}
        >
          {member.name}
        </div>
        <div
          style={{
            fontSize: '0.7rem',
            letterSpacing: '0.16em',
            color: 'var(--color-muted)',
            textTransform: 'uppercase',
          }}
        >
          {member.role} · LV {member.level}
        </div>
      </div>

      {member.equipped && (
        <div
          style={{
            fontSize: '0.7rem',
            color: 'var(--color-plasma)',
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
          }}
        >
          ● Assigned
        </div>
      )}

      {footer}
    </>
  );
}
