'use client';

import { useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { CrewCard } from '@/components/game/CrewCard';
import { api } from '@/lib/apiClient';
import type { CrewMember, Rarity } from '@/types/domain';

type RarityFilter = 'all' | Rarity;
type RoleFilter = 'all' | string;

const MOCK_CREW: CrewMember[] = [
  { id: 'c1', name: 'Nyx Solari',  role: 'captain',  rarity: 'legendary', level: 4, count: 1, equipped: true,  stats: { attack: 12, defense: 9, speed: 8 } },
  { id: 'c2', name: 'Kai Vance',   role: 'gunner',   rarity: 'epic',      level: 3, count: 2, equipped: true,  stats: { attack: 14, defense: 4, speed: 7 } },
  { id: 'c3', name: 'Dr. Orin',    role: 'medic',    rarity: 'rare',      level: 2, count: 3, equipped: true,  stats: { attack: 4,  defense: 6, speed: 6 } },
  { id: 'c4', name: 'Hex-9',       role: 'engineer', rarity: 'uncommon',  level: 2, count: 4, equipped: false, stats: { attack: 5,  defense: 8, speed: 5 } },
  { id: 'c5', name: 'Zara Rho',    role: 'pilot',    rarity: 'common',    level: 1, count: 5, equipped: false, stats: { attack: 3,  defense: 3, speed: 9 } },
  { id: 'c6', name: 'Patch',       role: 'scout',    rarity: 'common',    level: 1, count: 2, equipped: false, stats: { attack: 3,  defense: 2, speed: 10 } },
];

const RARITY_ORDER: Rarity[] = ['legendary', 'epic', 'rare', 'uncommon', 'common'];

export default function CrewPage() {
  return (
    <ProtectedRoute>
      <CrewView />
    </ProtectedRoute>
  );
}

function CrewView() {
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Ship capacity — backend should provide via /ships/active; fallback to 3
  const [capacity, setCapacity] = useState(3);

  useEffect(() => {
    // No crew endpoints on the backend yet — this page is a client-only preview.
    setCrew(MOCK_CREW);
    setCapacity(3);
    setLoading(false);
  }, []);

  const equippedCount = crew.filter((c) => c.equipped).length;
  const selected = crew.find((c) => c.id === selectedId) ?? null;
  const canCombine = selected && selected.count >= 2;

  const roles = useMemo(() => {
    const s = new Set(crew.map((c) => c.role));
    return Array.from(s);
  }, [crew]);

  const filtered = useMemo(() => {
    return crew
      .filter((c) => rarityFilter === 'all' || c.rarity === rarityFilter)
      .filter((c) => roleFilter === 'all' || c.role === roleFilter)
      .sort((a, b) => {
        const ra = RARITY_ORDER.indexOf(a.rarity);
        const rb = RARITY_ORDER.indexOf(b.rarity);
        if (ra !== rb) return ra - rb;
        return b.level - a.level;
      });
  }, [crew, rarityFilter, roleFilter]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const toggleEquip = (id: string) => {
    const target = crew.find((c) => c.id === id);
    if (!target) return;
    if (!target.equipped && equippedCount >= capacity) {
      flash(`Crew bay full — capacity ${capacity}.`);
      return;
    }
    setCrew((list) => list.map((c) => (c.id === id ? { ...c, equipped: !c.equipped } : c)));
  };

  const combine = () => {
    if (!selected || selected.count < 2) return;
    setCrew((list) =>
      list
        .map((c) =>
          c.id === selected.id
            ? { ...c, count: c.count - 2, level: c.level + 1 }
            : c,
        )
        .filter((c) => c.count > 0),
    );
    flash(`${selected.name} ranked up to Lv ${selected.level + 1}!`);
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div
        role="note"
        style={{
          border: '1px dashed rgba(255,159,28,0.5)',
          background: 'rgba(255,159,28,0.06)',
          color: 'var(--color-solar)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.6rem 0.85rem',
          fontSize: '0.82rem',
        }}
      >
        <strong style={{ letterSpacing: '0.12em' }}>CLIENT-ONLY PREVIEW:</strong>{' '}
        the current backend has no crew endpoints — this page runs on mock data so equip/combine
        actions won&apos;t persist across reloads.
      </div>
      <PageHeader
        eyebrow="CREW MANAGEMENT"
        title="Crew Bay"
        desc="Combine duplicates, assign your best to the active ship."
        actions={
          <div
            style={{
              textAlign: 'right',
              fontFamily: 'var(--font-display)',
              letterSpacing: '0.14em',
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>ASSIGNED</div>
            <div
              style={{
                fontSize: '1.4rem',
                color: equippedCount >= capacity ? 'var(--color-solar)' : 'var(--color-plasma)',
              }}
            >
              {equippedCount} / {capacity}
            </div>
          </div>
        }
      />

      {/* Toolbar */}
      <Panel title="Filters" scanline>
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <Chip active={rarityFilter === 'all'} onClick={() => setRarityFilter('all')}>
            All rarities
          </Chip>
          {RARITY_ORDER.map((r) => (
            <Chip
              key={r}
              active={rarityFilter === r}
              onClick={() => setRarityFilter(r)}
              className={`k-rarity-${r}`}
              tint
            >
              {r}
            </Chip>
          ))}
          <div
            aria-hidden
            style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.1)', margin: '0 0.25rem' }}
          />
          <Chip active={roleFilter === 'all'} onClick={() => setRoleFilter('all')}>
            All roles
          </Chip>
          {roles.map((r) => (
            <Chip key={r} active={roleFilter === r} onClick={() => setRoleFilter(r)}>
              {r}
            </Chip>
          ))}
        </div>

        {selected && (
          <div
            style={{
              marginTop: '1rem',
              paddingTop: '0.75rem',
              borderTop: '1px dashed rgba(255,255,255,0.1)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <div style={{ fontSize: '0.9rem' }}>
              <span className="k-text-muted">Selected: </span>
              <span className="k-display">{selected.name}</span>{' '}
              <span className="k-text-muted">
                · LV {selected.level} · ×{selected.count} owned
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button
                variant={selected.equipped ? 'danger' : 'primary'}
                onClick={() => toggleEquip(selected.id)}
              >
                {selected.equipped ? 'Unassign' : 'Assign to Ship'}
              </Button>
              <Button variant="cta" onClick={combine} disabled={!canCombine}>
                Combine 2 → +1 LV
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.85)',
            border: '1px solid var(--color-plasma)',
            color: 'var(--color-plasma)',
            padding: '0.6rem 1rem',
            borderRadius: 999,
            fontFamily: 'var(--font-display)',
            letterSpacing: '0.1em',
            zIndex: 40,
            boxShadow: 'var(--glow-plasma)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <Panel>
          <div className="k-pulse" style={{ color: 'var(--color-muted)', textAlign: 'center' }}>
            Scanning roster…
          </div>
        </Panel>
      ) : filtered.length === 0 ? (
        <Panel>
          <p className="k-text-muted" style={{ textAlign: 'center' }}>
            No crew match your filters.
          </p>
        </Panel>
      ) : (
        <div
          style={{
            display: 'grid',
            gap: '0.75rem',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          }}
        >
          {filtered.map((m) => (
            <CrewCard
              key={m.id}
              member={m}
              selected={selectedId === m.id}
              onClick={() => setSelectedId(m.id === selectedId ? null : m.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
  className = '',
  tint,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  tint?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={className}
      style={{
        padding: '0.4rem 0.75rem',
        fontSize: '0.72rem',
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        borderRadius: 999,
        border: `1px solid ${active ? (tint ? 'var(--rarity)' : 'var(--color-plasma)') : 'rgba(255,255,255,0.18)'}`,
        background: active
          ? tint
            ? 'color-mix(in srgb, var(--rarity) 18%, transparent)'
            : 'rgba(0,255,159,0.12)'
          : 'transparent',
        color: active ? (tint ? 'var(--rarity)' : 'var(--color-plasma)') : 'var(--color-muted)',
        cursor: 'pointer',
        transition: '160ms ease',
      }}
    >
      {children}
    </button>
  );
}
