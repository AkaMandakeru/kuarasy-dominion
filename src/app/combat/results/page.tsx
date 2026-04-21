'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import type { CombatResult } from '@/types/domain';

const MOCK_RESULT: CombatResult = {
  victory: true,
  playerTeam: [
    {
      id: 'p1',
      name: 'Nyx Solari',
      portrait: '🧑‍🚀',
      hp: 140,
      maxHp: 200,
      shield: 0,
      maxShield: 100,
      initiative: 14,
      isPlayer: true,
      reward: { xp: 220, credits: 340, loot: ['Plasma Cell', 'Nanite Patch'] },
    },
  ],
  enemyTeam: [
    {
      id: 'e1',
      name: 'Rust Cathedral Sentry',
      portrait: '🤖',
      hp: 0,
      maxHp: 220,
      shield: 0,
      maxShield: 60,
      initiative: 10,
      isPlayer: false,
    },
  ],
};

export default function CombatResultsPage() {
  return (
    <ProtectedRoute>
      <ResultsView />
    </ProtectedRoute>
  );
}

function ResultsView() {
  const router = useRouter();
  const [result, setResult] = useState<CombatResult | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('kuarasy.combat.result');
      if (raw) {
        setResult(JSON.parse(raw) as CombatResult);
        return;
      }
    } catch { /* ignore */ }
    setResult(MOCK_RESULT);
  }, []);

  const close = () => {
    try { sessionStorage.removeItem('kuarasy.combat.result'); } catch { /* ignore */ }
    router.push('/navigation');
  };

  if (!result) return null;

  const { victory, playerTeam, enemyTeam } = result;
  // Winners first, losers bottom
  const winners = victory ? playerTeam : enemyTeam;
  const losers = victory ? enemyTeam : playerTeam;

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0,0,0,0.78)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: '1rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: 680 }}>
        <Panel
          accent={victory ? 'plasma' : 'orange'}
          scanline
          style={{ padding: '1.75rem' }}
        >
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <div
              className="k-display"
              style={{
                color: victory ? 'var(--color-plasma)' : 'var(--color-shield)',
                fontSize: '0.8rem',
                letterSpacing: '0.3em',
              }}
            >
              {victory ? '⟢ MISSION SUCCESS ⟣' : '⟢ MISSION FAILED ⟣'}
            </div>
            <h1
              className="k-display"
              style={{
                fontSize: 'clamp(1.8rem, 5vw, 2.6rem)',
                margin: '0.5rem 0 0',
                textShadow: victory ? 'var(--glow-plasma)' : '0 0 18px rgba(255,77,109,0.4)',
              }}
            >
              {victory ? 'Victory' : 'Defeat'}
            </h1>
          </div>

          <SideTable title="Winners" combatants={winners} highlight />
          <div style={{ height: 12 }} />
          <SideTable title="Losers" combatants={losers} />

          <div
            style={{
              marginTop: '1.5rem',
              display: 'flex',
              gap: '0.5rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Button variant="cta" onClick={close}>
              Confirm & Close
            </Button>
            <Button variant="ghost" onClick={() => router.push('/profile')}>
              View Profile
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function SideTable({
  title,
  combatants,
  highlight,
}: {
  title: string;
  combatants: CombatResult['playerTeam'];
  highlight?: boolean;
}) {
  return (
    <div>
      <div
        className="k-display"
        style={{
          fontSize: '0.72rem',
          letterSpacing: '0.2em',
          color: highlight ? 'var(--color-plasma)' : 'var(--color-muted)',
          marginBottom: 6,
        }}
      >
        {title}
      </div>
      <div
        style={{
          border: `1px solid ${highlight ? 'rgba(0,255,159,0.3)' : 'rgba(255,255,255,0.1)'}`,
          borderRadius: 'var(--radius-sm)',
          overflow: 'hidden',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ background: 'rgba(0,194,255,0.08)' }}>
              <Th>Unit</Th>
              <Th align="right">HP</Th>
              <Th align="right">Shield</Th>
              <Th align="right">Rewards</Th>
            </tr>
          </thead>
          <tbody>
            {combatants.map((c) => (
              <tr
                key={c.id}
                style={{ borderTop: '1px dashed rgba(255,255,255,0.08)' }}
              >
                <Td>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <span style={{ fontSize: '1.3rem' }}>{c.portrait ?? '👤'}</span>
                    <div>
                      <div>{c.name}</div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          letterSpacing: '0.14em',
                          color: 'var(--color-muted)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {c.isPlayer ? 'Player' : 'Hostile'}
                      </div>
                    </div>
                  </div>
                </Td>
                <Td align="right" mono>
                  {c.hp}/{c.maxHp}
                </Td>
                <Td align="right" mono>
                  {c.shield}/{c.maxShield}
                </Td>
                <Td align="right">
                  {'reward' in c && c.reward ? (
                    <div style={{ fontSize: '0.8rem' }}>
                      <span className="k-text-plasma">+{c.reward.xp} XP</span>
                      <span style={{ color: 'var(--color-muted)' }}> · </span>
                      <span className="k-text-solar">+{c.reward.credits}¢</span>
                      {c.reward.loot && c.reward.loot.length > 0 && (
                        <div
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--color-muted)',
                            marginTop: 2,
                          }}
                        >
                          {c.reward.loot.join(', ')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--color-muted)' }}>—</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({ children, align }: { children: React.ReactNode; align?: 'right' }) {
  return (
    <th
      style={{
        textAlign: align ?? 'left',
        padding: '0.55rem 0.7rem',
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.14em',
        fontSize: '0.7rem',
        color: 'var(--color-nebula)',
        textTransform: 'uppercase',
      }}
    >
      {children}
    </th>
  );
}
function Td({
  children,
  align,
  mono,
}: {
  children: React.ReactNode;
  align?: 'right';
  mono?: boolean;
}) {
  return (
    <td
      style={{
        padding: '0.55rem 0.7rem',
        textAlign: align ?? 'left',
        fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
        verticalAlign: 'middle',
      }}
    >
      {children}
    </td>
  );
}
