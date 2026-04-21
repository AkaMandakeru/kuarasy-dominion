'use client';

import { useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { api } from '@/lib/apiClient';
import type { Achievement } from '@/types/domain';

const MOCK: Achievement[] = [
  { id: 'a1', name: 'First Jump',      description: 'Complete your first warp jump.',     topic: 'Navigation', subtopic: 'Planets',  unlocked: true,  icon: '🪐' },
  { id: 'a2', name: 'Touch Earth',     description: 'Visit Earth.',                        topic: 'Navigation', subtopic: 'Planets',  unlocked: false, icon: '🌍' },
  { id: 'a3', name: 'Mars Bound',      description: 'Visit Mars.',                         topic: 'Navigation', subtopic: 'Planets',  unlocked: false, icon: '🔴' },
  { id: 'a4', name: 'Hive Crawler',    description: 'Clear a Moloch Hive dungeon.',        topic: 'Navigation', subtopic: 'Dungeons', unlocked: true,  icon: '🐝' },
  { id: 'a5', name: 'Wolverine Hunter',description: 'Clear a Wolverine dungeon.',          topic: 'Navigation', subtopic: 'Dungeons', unlocked: false, icon: '🐺' },
  { id: 'a6', name: 'Bat Slayer',      description: 'Defeat 10 Voidbats.',                 topic: 'Combat',     subtopic: 'Monsters', unlocked: true,  icon: '🦇' },
  { id: 'a7', name: 'Wolverine Bane',  description: 'Defeat 5 Wolverines.',                topic: 'Combat',     subtopic: 'Monsters', unlocked: false, icon: '🐺' },
  { id: 'a8', name: 'Faction A Foe',   description: 'Defeat a Faction A captain.',         topic: 'Combat',     subtopic: 'Humans',   unlocked: false, icon: '🛡️' },
  { id: 'a9', name: 'Faction B Foe',   description: 'Defeat a Faction B captain.',         topic: 'Combat',     subtopic: 'Humans',   unlocked: false, icon: '⚔️' },
];

type Grouped = Record<string, Record<string, Achievement[]>>;

export default function AchievementsPage() {
  return (
    <ProtectedRoute>
      <AchievementsView />
    </ProtectedRoute>
  );
}

function AchievementsView() {
  const [data, setData] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [openTopics, setOpenTopics] = useState<Record<string, boolean>>({});
  const [openSubs, setOpenSubs] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<Achievement[]>('/achievements');
        setData(res && res.length ? res : MOCK);
      } catch {
        setData(MOCK);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.topic.toLowerCase().includes(q) ||
        a.subtopic.toLowerCase().includes(q),
    );
  }, [data, query]);

  const grouped = useMemo<Grouped>(() => {
    const out: Grouped = {};
    for (const a of filtered) {
      out[a.topic] ??= {};
      out[a.topic][a.subtopic] ??= [];
      out[a.topic][a.subtopic].push(a);
    }
    return out;
  }, [filtered]);

  // default-open all topics on first load
  useEffect(() => {
    if (Object.keys(openTopics).length === 0 && data.length > 0) {
      const init: Record<string, boolean> = {};
      for (const t of Object.keys(grouped)) init[t] = true;
      setOpenTopics(init);
    }
  }, [data, grouped, openTopics]);

  const totalUnlocked = data.filter((a) => a.unlocked).length;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="ARCHIVE"
        title="Achievements"
        desc="Every milestone, cataloged. Tap a topic to expand its sub-indices."
        actions={
          <div style={{ textAlign: 'right' }}>
            <div
              className="k-display"
              style={{ fontSize: '0.7rem', color: 'var(--color-muted)', letterSpacing: '0.2em' }}
            >
              UNLOCKED
            </div>
            <div
              className="k-display"
              style={{ fontSize: '1.4rem', color: 'var(--color-plasma)' }}
            >
              {totalUnlocked} / {data.length}
            </div>
          </div>
        }
      />

      <Panel>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search achievements…"
          className="k-input"
          style={{ width: '100%' }}
          aria-label="Search achievements"
        />
      </Panel>

      {loading ? (
        <Panel>
          <div className="k-pulse k-text-muted" style={{ textAlign: 'center' }}>
            Querying archive…
          </div>
        </Panel>
      ) : Object.keys(grouped).length === 0 ? (
        <Panel>
          <p className="k-text-muted" style={{ textAlign: 'center' }}>
            No records match “{query}”.
          </p>
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {Object.entries(grouped).map(([topic, subs]) => {
            const topicOpen = openTopics[topic] ?? true;
            const topicTotal = Object.values(subs).flat().length;
            const topicUnlocked = Object.values(subs)
              .flat()
              .filter((a) => a.unlocked).length;
            return (
              <div key={topic} className="k-panel" style={{ padding: '0.75rem 1rem' }}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenTopics((s) => ({ ...s, [topic]: !topicOpen }))
                  }
                  aria-expanded={topicOpen}
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-white)',
                    cursor: 'pointer',
                    padding: '0.25rem 0',
                    textAlign: 'left',
                  }}
                >
                  <span
                    className="k-display"
                    style={{ fontSize: '1rem', letterSpacing: '0.14em' }}
                  >
                    {topic}
                  </span>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '0.72rem',
                        letterSpacing: '0.16em',
                        color: 'var(--color-plasma)',
                      }}
                    >
                      {topicUnlocked}/{topicTotal}
                    </span>
                    <span
                      aria-hidden
                      style={{
                        fontSize: '1rem',
                        color: 'var(--color-nebula)',
                        transform: topicOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                        transition: 'transform 180ms ease',
                        display: 'inline-block',
                      }}
                    >
                      ▸
                    </span>
                  </span>
                </button>

                {topicOpen && (
                  <div
                    style={{
                      marginTop: '0.6rem',
                      display: 'grid',
                      gap: '0.5rem',
                    }}
                  >
                    {Object.entries(subs).map(([sub, list]) => {
                      const key = `${topic}::${sub}`;
                      const subOpen = openSubs[key] ?? true;
                      const subUnlocked = list.filter((a) => a.unlocked).length;
                      return (
                        <div
                          key={sub}
                          style={{
                            border: '1px solid rgba(0,194,255,0.18)',
                            borderRadius: 'var(--radius-sm)',
                            overflow: 'hidden',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSubs((s) => ({ ...s, [key]: !subOpen }))
                            }
                            aria-expanded={subOpen}
                            style={{
                              width: '100%',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.5rem 0.75rem',
                              background: 'rgba(0,194,255,0.06)',
                              border: 'none',
                              color: 'var(--color-nebula)',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            <span
                              className="k-display"
                              style={{
                                fontSize: '0.78rem',
                                letterSpacing: '0.18em',
                                textTransform: 'uppercase',
                              }}
                            >
                              › {sub}
                            </span>
                            <span
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontSize: '0.7rem',
                                letterSpacing: '0.14em',
                                color: 'var(--color-plasma)',
                              }}
                            >
                              {subUnlocked}/{list.length}
                            </span>
                          </button>
                          {subOpen && (
                            <ul
                              style={{
                                listStyle: 'none',
                                margin: 0,
                                padding: '0.25rem 0',
                              }}
                            >
                              {list.map((a) => (
                                <li
                                  key={a.id}
                                  style={{
                                    display: 'flex',
                                    gap: '0.75rem',
                                    padding: '0.6rem 0.85rem',
                                    borderTop: '1px dashed rgba(255,255,255,0.06)',
                                    alignItems: 'center',
                                    opacity: a.unlocked ? 1 : 0.55,
                                  }}
                                >
                                  <span
                                    aria-hidden
                                    style={{
                                      fontSize: '1.5rem',
                                      width: 40,
                                      height: 40,
                                      borderRadius: 'var(--radius-sm)',
                                      display: 'grid',
                                      placeItems: 'center',
                                      border: `1px solid ${a.unlocked ? 'var(--color-plasma)' : 'rgba(255,255,255,0.15)'}`,
                                      background: a.unlocked
                                        ? 'rgba(0,255,159,0.08)'
                                        : 'rgba(255,255,255,0.03)',
                                      flexShrink: 0,
                                    }}
                                  >
                                    {a.icon ?? '🏅'}
                                  </span>
                                  <div style={{ minWidth: 0, flex: 1 }}>
                                    <div
                                      className="k-display"
                                      style={{
                                        fontSize: '0.9rem',
                                        color: a.unlocked ? 'var(--color-white)' : 'var(--color-muted)',
                                      }}
                                    >
                                      {a.name}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: '0.78rem',
                                        color: 'var(--color-muted)',
                                      }}
                                    >
                                      {a.description}
                                    </div>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.7rem',
                                      letterSpacing: '0.16em',
                                      fontFamily: 'var(--font-display)',
                                      textTransform: 'uppercase',
                                      color: a.unlocked ? 'var(--color-plasma)' : 'var(--color-muted)',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {a.unlocked ? '● Unlocked' : 'Locked'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
