'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/apiClient';
import type { Dungeon } from '@/types/domain';

const HEAL_CHARGES = 2;

interface VictoryPayload {
  dungeonCode: string;
  credits: number;
  points: number;
  roomsCleared: number;
}

export default function DungeonPage() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <Panel accent="blue" scanline>
            <div
              className="k-pulse k-text-muted"
              style={{ textAlign: 'center', padding: '1.5rem' }}
            >
              Locking onto dungeon…
            </div>
          </Panel>
        }
      >
        <DungeonView />
      </Suspense>
    </ProtectedRoute>
  );
}

function DungeonView() {
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = params.code;
  const cleared = searchParams.get('cleared') === '1';

  const [dungeon, setDungeon] = useState<Dungeon | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [victory, setVictory] = useState<VictoryPayload | null>(null);

  useEffect(() => {
    if (!code) return;

    let cached: Dungeon | null = null;
    try {
      const raw = sessionStorage.getItem('kuarasy.combat.dungeon');
      if (raw) cached = JSON.parse(raw) as Dungeon;
    } catch { /* ignore */ }

    if (cached && cached.code === code) {
      setDungeon(cached);
    } else {
      (async () => {
        try {
          const list = await api.get<Dungeon[]>('/combat/dungeons');
          const match = list.find((d) => d.code === code);
          if (match) {
            setDungeon(match);
            try {
              sessionStorage.setItem('kuarasy.combat.dungeon', JSON.stringify(match));
            } catch { /* ignore */ }
          } else {
            setLoadError('Dungeon not found.');
          }
        } catch {
          setLoadError('Could not reach dungeon registry.');
        }
      })();
    }

    if (cleared) {
      try {
        const raw = sessionStorage.getItem('kuarasy.combat.result');
        if (raw) {
          const parsed = JSON.parse(raw) as VictoryPayload;
          if (parsed && parsed.dungeonCode === code) setVictory(parsed);
        }
      } catch { /* ignore */ }
    }
  }, [code, cleared]);

  const totals = useMemo(() => {
    if (!dungeon) return { rooms: 0, foes: 0 };
    const rooms = dungeon.rooms?.length ?? 0;
    const foes = dungeon.rooms?.reduce((n, r) => n + (r.encounters?.length ?? 0), 0) ?? 0;
    return { rooms, foes };
  }, [dungeon]);

  const resetRun = () => {
    try {
      sessionStorage.removeItem('kuarasy.combat.party');
      sessionStorage.setItem('kuarasy.combat.heals', String(HEAL_CHARGES));
      sessionStorage.removeItem('kuarasy.combat.result');
    } catch { /* ignore */ }
  };

  const enterDungeon = () => {
    if (!dungeon) return;
    resetRun();
    router.push(`/combat?destination=${encodeURIComponent(dungeon.code)}&room=0`);
  };

  const returnToBase = () => {
    try {
      sessionStorage.removeItem('kuarasy.combat.result');
      sessionStorage.removeItem('kuarasy.combat.party');
      sessionStorage.removeItem('kuarasy.combat.heals');
    } catch { /* ignore */ }
    router.push('/navigation');
  };

  if (loadError) {
    return (
      <Panel accent="orange">
        <p>{loadError}</p>
        <Button variant="ghost" onClick={() => router.push('/navigation')}>
          ← Back to Navigation
        </Button>
      </Panel>
    );
  }

  if (!dungeon) {
    return (
      <Panel accent="blue" scanline>
        <div
          className="k-pulse k-text-muted"
          style={{ textAlign: 'center', padding: '1.5rem' }}
        >
          Locking onto dungeon…
        </div>
      </Panel>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow={cleared && victory ? 'DUNGEON CLEARED' : 'DUNGEON BRIEFING'}
        title={dungeon.name}
        desc={dungeon.description}
      />

      {cleared && victory && (
        <Panel
          accent="plasma"
          scanline
          style={{ padding: '1.5rem', textAlign: 'center' }}
        >
          <div
            className="k-display"
            style={{ color: 'var(--color-solar)', letterSpacing: '0.3em', fontSize: '0.75rem' }}
          >
            ⟢ VICTORY ⟣
          </div>
          <h2
            className="k-display"
            style={{
              fontSize: 'clamp(1.6rem, 4vw, 2.4rem)',
              margin: '0.5rem 0 0.75rem',
              textShadow: 'var(--glow-plasma)',
            }}
          >
            The {dungeon.name} is yours.
          </h2>
          <p className="k-text-muted" style={{ maxWidth: 520, margin: '0 auto 1.25rem' }}>
            {victory.roomsCleared} room{victory.roomsCleared === 1 ? '' : 's'} cleared. The
            hostiles won&apos;t be rebuilding any time soon.
          </p>
          <div
            style={{
              display: 'flex',
              gap: '1rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginBottom: '1.25rem',
            }}
          >
            <RewardTile label="Credits" value={`+${victory.credits.toLocaleString()} ¤`} />
            <RewardTile label="Points" value={`+${victory.points}`} />
          </div>
          <div
            style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}
          >
            <Button variant="ghost" icon="🏠" onClick={returnToBase}>
              Return to Base
            </Button>
            <Button variant="cta" icon="⚡" onClick={enterDungeon}>
              Enter Again
            </Button>
          </div>
        </Panel>
      )}

      <div
        style={{
          display: 'grid',
          gap: '1rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        }}
      >
        <StatTile label="Min Level" value={String(dungeon.min_level)} accent="nebula" />
        <StatTile label="Rooms" value={String(totals.rooms)} accent="plasma" />
        <StatTile label="Hostiles" value={String(totals.foes)} accent="shield" />
        <StatTile
          label="Reward"
          value={`${dungeon.money_reward.toLocaleString()} ¤`}
          accent="solar"
        />
      </div>

      <Panel
        title="Intel · Rooms"
        actions={
          <span
            className="k-display"
            style={{
              fontSize: '0.7rem',
              color: 'var(--color-muted)',
              letterSpacing: '0.2em',
            }}
          >
            {totals.rooms} room{totals.rooms === 1 ? '' : 's'}
          </span>
        }
      >
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {dungeon.rooms.map((room) => (
            <div
              key={room.room_number}
              className="k-panel"
              style={{
                padding: '0.85rem',
                borderColor: 'rgba(0,194,255,0.25)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '0.5rem',
                }}
              >
                <div
                  className="k-display"
                  style={{ fontSize: '0.9rem', letterSpacing: '0.15em' }}
                >
                  ROOM {room.room_number}
                </div>
                <div
                  style={{
                    fontSize: '0.7rem',
                    color: 'var(--color-muted)',
                    letterSpacing: '0.18em',
                    fontFamily: 'var(--font-display)',
                    textTransform: 'uppercase',
                  }}
                >
                  {room.encounters.length} hostile
                  {room.encounters.length === 1 ? '' : 's'}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {room.encounters.map((e, i) => (
                  <span
                    key={`${e.monster_code}-${i}`}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.2rem 0.55rem',
                      border: `1px solid ${
                        e.role === 'boss'
                          ? 'var(--color-solar)'
                          : 'rgba(255,255,255,0.15)'
                      }`,
                      borderRadius: 999,
                      color: e.role === 'boss' ? 'var(--color-solar)' : 'var(--color-muted)',
                      fontFamily: 'var(--font-display)',
                      letterSpacing: '0.1em',
                    }}
                  >
                    {e.name} · {e.hp}hp
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {!cleared && (
        <div style={{ position: 'sticky', bottom: 16, zIndex: 5 }}>
          <Panel accent="orange" style={{ padding: '1rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <div
                  className="k-display"
                  style={{
                    fontSize: '0.7rem',
                    color: 'var(--color-muted)',
                    letterSpacing: '0.2em',
                  }}
                >
                  READY WHEN YOU ARE
                </div>
                <div style={{ fontSize: '1.05rem' }}>
                  First contact: {dungeon.rooms[0]?.encounters?.length ?? 0} hostile
                  {dungeon.rooms[0]?.encounters?.length === 1 ? '' : 's'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button variant="ghost" onClick={() => router.push('/navigation')}>
                  Abort
                </Button>
                <Button variant="cta" icon="⚡" onClick={enterDungeon}>
                  Enter
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: 'nebula' | 'plasma' | 'shield' | 'solar';
}) {
  const colorMap = {
    nebula: 'var(--color-nebula)',
    plasma: 'var(--color-plasma)',
    shield: 'var(--color-shield)',
    solar: 'var(--color-solar)',
  };
  return (
    <div
      className="k-panel"
      style={{
        padding: '0.9rem',
        borderColor: colorMap[accent],
      }}
    >
      <div
        className="k-display"
        style={{
          fontSize: '0.65rem',
          letterSpacing: '0.2em',
          color: 'var(--color-muted)',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </div>
      <div
        className="k-display"
        style={{ fontSize: '1.6rem', color: colorMap[accent], marginTop: '0.25rem' }}
      >
        {value}
      </div>
    </div>
  );
}

function RewardTile({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: '0.75rem 1.25rem',
        border: '1px solid var(--color-solar)',
        borderRadius: 'var(--radius-sm)',
        background: 'rgba(255,159,28,0.08)',
        minWidth: 140,
      }}
    >
      <div
        className="k-display"
        style={{
          fontSize: '0.65rem',
          letterSpacing: '0.2em',
          color: 'var(--color-muted)',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </div>
      <div
        className="k-display"
        style={{ fontSize: '1.4rem', color: 'var(--color-solar)', marginTop: '0.25rem' }}
      >
        {value}
      </div>
    </div>
  );
}
