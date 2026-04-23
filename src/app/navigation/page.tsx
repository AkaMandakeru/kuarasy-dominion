'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/apiClient';
import type { Dungeon } from '@/types/domain';

const MOCK_DUNGEONS: Dungeon[] = [
  {
    code: 'void_nest_alpha',
    name: 'Void Nest Alpha',
    description:
      'A derelict station overrun by the Void Swarm. Clear all rooms to purge the infestation.',
    min_level: 1,
    money_reward: 500,
    rooms: [],
  },
];

export default function NavigationPage() {
  return (
    <ProtectedRoute>
      <NavigationView />
    </ProtectedRoute>
  );
}

/** Deterministic pseudo-coords from a dungeon code so the radar has a stable
 * layout. The backend returns no spatial data — this is purely a visual aid. */
function coordsFor(code: string): { x: number; y: number } {
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const angle = ((h >>> 0) % 360) * (Math.PI / 180);
  const radius = 60 + ((h >>> 9) % 260);
  return {
    x: Math.round(Math.cos(angle) * radius),
    y: Math.round(Math.sin(angle) * radius),
  };
}

const WARP_SECONDS = 10;

function NavigationView() {
  const router = useRouter();
  const [dungeons, setDungeons] = useState<Dungeon[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [warp, setWarp] = useState<{ dungeon: Dungeon; remaining: number } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.get<Dungeon[]>('/combat/dungeons');
        setDungeons(data && data.length ? data : MOCK_DUNGEONS);
      } catch {
        setDungeons(MOCK_DUNGEONS);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const plotted = useMemo(
    () => dungeons.map((d) => ({ ...d, coords: coordsFor(d.code) })),
    [dungeons],
  );

  const selected = plotted.find((d) => d.code === selectedCode) ?? null;

  useEffect(() => {
    if (!warp) return;
    if (warp.remaining <= 0) {
      const dest = warp.dungeon.code;
      setWarp(null);
      router.push(`/dungeons/${encodeURIComponent(dest)}`);
      return;
    }
    const t = setTimeout(
      () => setWarp((w) => (w ? { ...w, remaining: w.remaining - 1 } : null)),
      1000,
    );
    return () => clearTimeout(t);
  }, [warp, router]);

  const jump = async () => {
    if (!selected || warp) return;
    const { coords: _coords, ...dungeon } = selected;
    try {
      sessionStorage.setItem('kuarasy.combat.dungeon', JSON.stringify(dungeon));
      sessionStorage.removeItem('kuarasy.combat.party');
      sessionStorage.removeItem('kuarasy.combat.heals');
      sessionStorage.removeItem('kuarasy.combat.result');
    } catch { /* ignore quota/disabled storage */ }
    setWarp({ dungeon, remaining: WARP_SECONDS });
    api.post('/navigation/jump', { destinationId: selected.code }).catch(() => {});
  };

  const jumping = warp !== null;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="NAVIGATION"
        title="Sector Dashboard"
        desc="Plot a jump. Each dungeon rolls its own encounters."
      />

      <div
        style={{
          display: 'grid',
          gap: '1.25rem',
          gridTemplateColumns: '1fr',
        }}
      >
        <Panel accent="blue" scanline title="Sector 04 · Live Radar">
          <RadarMap
            dungeons={plotted}
            selectedCode={selectedCode}
            onSelect={setSelectedCode}
          />
        </Panel>

        <Panel title="Charted Dungeons" actions={
          <span
            className="k-display"
            style={{ fontSize: '0.7rem', color: 'var(--color-muted)', letterSpacing: '0.2em' }}
          >
            {plotted.length} signals
          </span>
        }>
          {loading ? (
            <div className="k-pulse k-text-muted" style={{ textAlign: 'center', padding: '1rem' }}>
              Sweeping subspace…
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.6rem' }}>
              {plotted.map((d) => {
                const active = d.code === selectedCode;
                const threat = Math.max(1, Math.min(5, d.min_level));
                const roomCount = d.rooms?.length ?? 0;
                return (
                  <button
                    type="button"
                    key={d.code}
                    onClick={() => setSelectedCode(active ? null : d.code)}
                    aria-pressed={active}
                    className="k-panel"
                    style={{
                      padding: '0.9rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      borderColor: active ? 'var(--color-plasma)' : undefined,
                      boxShadow: active ? 'var(--glow-plasma)' : undefined,
                      color: 'var(--color-white)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '0.5rem',
                      }}
                    >
                      <div>
                        <div className="k-display" style={{ fontSize: '1rem' }}>
                          {d.name}
                        </div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            letterSpacing: '0.16em',
                            color: 'var(--color-muted)',
                            textTransform: 'uppercase',
                          }}
                        >
                          Dungeon · {roomCount} room{roomCount === 1 ? '' : 's'}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          className="k-mono"
                          style={{ fontSize: '0.8rem', color: 'var(--color-nebula)' }}
                        >
                          MIN LV {d.min_level}
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--color-solar)',
                            fontFamily: 'var(--font-display)',
                            letterSpacing: '0.14em',
                          }}
                        >
                          +{d.money_reward.toLocaleString()} ¤
                        </div>
                      </div>
                    </div>
                    {d.description && (
                      <p
                        className="k-text-muted"
                        style={{ fontSize: '0.82rem', margin: '0.4rem 0 0' }}
                      >
                        {d.description}
                      </p>
                    )}
                    <div
                      style={{
                        marginTop: 8,
                        display: 'flex',
                        gap: 4,
                      }}
                    >
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          aria-hidden
                          style={{
                            width: 16,
                            height: 4,
                            borderRadius: 2,
                            background:
                              i < threat
                                ? 'var(--color-solar)'
                                : 'rgba(255,255,255,0.12)',
                          }}
                        />
                      ))}
                      <span
                        style={{
                          fontSize: '0.65rem',
                          letterSpacing: '0.18em',
                          color: 'var(--color-muted)',
                          textTransform: 'uppercase',
                          marginLeft: 6,
                        }}
                      >
                        Threat
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <div
        style={{
          position: 'sticky',
          bottom: 16,
          zIndex: 5,
        }}
      >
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
                style={{ fontSize: '0.7rem', color: 'var(--color-muted)', letterSpacing: '0.2em' }}
              >
                JUMP TARGET
              </div>
              <div style={{ fontSize: '1.1rem' }}>
                {selected ? selected.name : '— Select a dungeon —'}
              </div>
            </div>
            <Button
              variant="cta"
              icon="🌀"
              disabled={!selected || jumping}
              onClick={jump}
            >
              {jumping ? 'Jumping…' : 'Engage Warp'}
            </Button>
          </div>
        </Panel>
      </div>

      {warp && <WarpOverlay dungeon={warp.dungeon} remaining={warp.remaining} total={WARP_SECONDS} />}
    </div>
  );
}

function WarpOverlay({
  dungeon,
  remaining,
  total,
}: {
  dungeon: Dungeon;
  remaining: number;
  total: number;
}) {
  const pct = Math.max(0, Math.min(1, (total - remaining) / total));
  return (
    <div
      role="dialog"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        display: 'grid',
        placeItems: 'center',
        background: 'rgba(5,7,10,0.92)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <div
        style={{
          display: 'grid',
          gap: '1.25rem',
          placeItems: 'center',
          padding: '2rem',
          maxWidth: 520,
          width: '100%',
          textAlign: 'center',
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'relative',
            width: 160,
            height: 160,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '50%',
            border: '1px dashed rgba(0,194,255,0.5)',
            background:
              'radial-gradient(circle at center, rgba(0,194,255,0.3), transparent 60%)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 12,
              borderRadius: '50%',
              border: '1px dashed rgba(0,255,159,0.5)',
              animation: 'k-pulse 2s ease-in-out infinite',
            }}
          />
          <div style={{ fontSize: '3.2rem' }}>🌀</div>
        </div>
        <div
          className="k-display"
          style={{ color: 'var(--color-nebula)', fontSize: '0.7rem', letterSpacing: '0.3em' }}
        >
          ENGAGING WARP DRIVE
        </div>
        <div
          className="k-display"
          style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', textShadow: 'var(--glow-plasma)' }}
        >
          {dungeon.name}
        </div>
        <div
          style={{
            width: '100%',
            maxWidth: 360,
            height: 6,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.08)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct * 100}%`,
              height: '100%',
              background:
                'linear-gradient(90deg, var(--color-plasma), var(--color-nebula))',
              transition: 'width 900ms linear',
            }}
          />
        </div>
        <div
          className="k-mono"
          style={{ color: 'var(--color-solar)', fontSize: '1.1rem', letterSpacing: '0.2em' }}
        >
          ETA {Math.max(0, remaining)}s
        </div>
      </div>
    </div>
  );
}

type PlottedDungeon = Dungeon & { coords: { x: number; y: number } };

function RadarMap({
  dungeons,
  selectedCode,
  onSelect,
}: {
  dungeons: PlottedDungeon[];
  selectedCode: string | null;
  onSelect: (code: string) => void;
}) {
  const size = 320;
  const half = size / 2;
  const coords = dungeons.map((d) => ({ d, x: d.coords.x, y: d.coords.y }));
  const max = Math.max(
    1,
    ...coords.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]),
  );
  const scale = (half - 20) / max;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '1 / 1',
        maxWidth: size,
        margin: '0 auto',
        borderRadius: '50%',
        border: '1px solid rgba(0,194,255,0.35)',
        background:
          'radial-gradient(circle at center, rgba(0,194,255,0.15), transparent 60%)',
        overflow: 'hidden',
      }}
    >
      {[0.25, 0.5, 0.75].map((r) => (
        <div
          key={r}
          aria-hidden
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: `${r * 100}%`,
            height: `${r * 100}%`,
            borderRadius: '50%',
            border: '1px dashed rgba(0,194,255,0.2)',
          }}
        />
      ))}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          bottom: 0,
          width: 1,
          background: 'rgba(0,194,255,0.2)',
        }}
      />
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          height: 1,
          background: 'rgba(0,194,255,0.2)',
        }}
      />
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 14,
          height: 14,
          borderRadius: '50%',
          background: 'var(--color-plasma)',
          boxShadow: 'var(--glow-plasma)',
        }}
        title="Your ship"
      />
      {coords.map(({ d, x, y }) => {
        const px = x * scale;
        const py = -y * scale;
        const active = d.code === selectedCode;
        return (
          <button
            type="button"
            key={d.code}
            onClick={() => onSelect(d.code)}
            aria-pressed={active}
            title={d.name}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: `translate(calc(-50% + ${px}px), calc(-50% + ${py}px))`,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: active ? 'var(--color-solar)' : 'var(--color-nebula)',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                width: active ? 16 : 10,
                height: active ? 16 : 10,
                borderRadius: '50%',
                background: active ? 'var(--color-solar)' : 'var(--color-nebula)',
                boxShadow: active ? 'var(--glow-solar)' : 'var(--glow-nebula)',
                transition: '160ms ease',
              }}
            />
            <span
              style={{
                fontSize: '0.65rem',
                marginTop: 2,
                fontFamily: 'var(--font-display)',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                color: active ? 'var(--color-solar)' : 'var(--color-muted)',
              }}
            >
              {d.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
