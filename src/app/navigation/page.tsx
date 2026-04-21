'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/apiClient';
import type { Destination } from '@/types/domain';

const MOCK_DESTINATIONS: Destination[] = [
  {
    id: 'd1',
    name: 'Moloch Hive',
    type: 'dungeon',
    coords: { x: 142, y: -87 },
    distance: 3.4,
    difficulty: 1,
    description: 'Abandoned insectoid nest. Reports of swarm activity.',
  },
  {
    id: 'd2',
    name: 'Rust Cathedral',
    type: 'dungeon',
    coords: { x: 212, y: 340 },
    distance: 7.9,
    difficulty: 3,
    description: 'Derelict ark-ship piloted by malfunctioning sentries.',
  },
  {
    id: 'd3',
    name: 'Veil of Sarak',
    type: 'dungeon',
    coords: { x: -56, y: 188 },
    distance: 12.1,
    difficulty: 5,
    description: 'Nebula-shrouded dungeon. Signal cuts out mid-route.',
  },
];

export default function NavigationPage() {
  return (
    <ProtectedRoute>
      <NavigationView />
    </ProtectedRoute>
  );
}

function NavigationView() {
  const router = useRouter();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [jumping, setJumping] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.get<Destination[]>('/navigation/destinations');
        setDestinations(data && data.length ? data : MOCK_DESTINATIONS);
      } catch {
        setDestinations(MOCK_DESTINATIONS);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selected = destinations.find((d) => d.id === selectedId) ?? null;

  const jump = async () => {
    if (!selected) return;
    setJumping(true);
    try {
      await api.post('/navigation/jump', { destinationId: selected.id }).catch(() => {});
      // simulate encounter → combat start
      router.push(`/combat?destination=${encodeURIComponent(selected.id)}`);
    } finally {
      setJumping(false);
    }
  };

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
        {/* Radar view */}
        <Panel accent="blue" scanline title="Sector 04 · Live Radar">
          <RadarMap
            destinations={destinations}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </Panel>

        {/* Destination list */}
        <Panel title="Charted Destinations" actions={
          <span
            className="k-display"
            style={{ fontSize: '0.7rem', color: 'var(--color-muted)', letterSpacing: '0.2em' }}
          >
            {destinations.length} signals
          </span>
        }>
          {loading ? (
            <div className="k-pulse k-text-muted" style={{ textAlign: 'center', padding: '1rem' }}>
              Sweeping subspace…
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.6rem' }}>
              {destinations.map((d) => {
                const active = d.id === selectedId;
                return (
                  <button
                    type="button"
                    key={d.id}
                    onClick={() => setSelectedId(active ? null : d.id)}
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
                          {d.type}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          className="k-mono"
                          style={{ fontSize: '0.8rem', color: 'var(--color-nebula)' }}
                        >
                          ({d.coords.x}, {d.coords.y})
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--color-solar)',
                            fontFamily: 'var(--font-display)',
                            letterSpacing: '0.14em',
                          }}
                        >
                          {d.distance} ly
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
                              i < (d.difficulty ?? 1)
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

      {/* Jump bar */}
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
                {selected ? selected.name : '— Select a destination —'}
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
    </div>
  );
}

function RadarMap({
  destinations,
  selectedId,
  onSelect,
}: {
  destinations: Destination[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const size = 320;
  const half = size / 2;
  const coords = destinations.map((d) => ({ d, x: d.coords.x, y: d.coords.y }));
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
      {/* Player */}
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
        const py = -y * scale; // flip for screen coords
        const active = d.id === selectedId;
        return (
          <button
            type="button"
            key={d.id}
            onClick={() => onSelect(d.id)}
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
