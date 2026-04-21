'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { StatBar } from '@/components/ui/StatBar';
import { api } from '@/lib/apiClient';
import type { Combatant, Skill } from '@/types/domain';

const MOCK_PLAYER: Combatant = {
  id: 'p1',
  name: 'Nyx Solari',
  portrait: '🧑‍🚀',
  hp: 180,
  maxHp: 200,
  shield: 80,
  maxShield: 100,
  initiative: 14,
  isPlayer: true,
};

const MOCK_ENEMY: Combatant = {
  id: 'e1',
  name: 'Rust Cathedral Sentry',
  portrait: '🤖',
  hp: 220,
  maxHp: 220,
  shield: 60,
  maxShield: 60,
  initiative: 10,
  isPlayer: false,
};

const MOCK_SKILLS: Skill[] = [
  { id: 'sk-shoot',  name: 'Plasma Bolt', icon: '🔥', description: 'Direct damage.', cost: 0 },
  { id: 'sk-rail',   name: 'Railgun Slug', icon: '⚡', description: 'High damage, slow.', cooldown: 2 },
  { id: 'sk-shield', name: 'Raise Shield', icon: '🛡️', description: 'Restore +30 shield.', cooldown: 3 },
  { id: 'sk-heal',   name: 'Nanite Patch', icon: '💊', description: 'Restore +25 HP.', cooldown: 3 },
  { id: 'sk-emp',    name: 'EMP Burst',  icon: '💥', description: 'Strip enemy shield.', cooldown: 4 },
  { id: 'sk-flee',   name: 'Disengage',  icon: '🏃', description: 'Attempt to flee.' },
];

export default function CombatPage() {
  return (
    <ProtectedRoute>
      <CombatView />
    </ProtectedRoute>
  );
}

function CombatView() {
  const router = useRouter();
  const [player, setPlayer] = useState<Combatant>(MOCK_PLAYER);
  const [enemy, setEnemy] = useState<Combatant>(MOCK_ENEMY);
  const [skills, setSkills] = useState<Skill[]>(MOCK_SKILLS);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [log, setLog] = useState<string[]>([
    'Encounter initialized. Initiative rolls locked in.',
  ]);
  const [turn, setTurn] = useState(1);
  const [activeSide, setActiveSide] = useState<'player' | 'enemy'>(
    MOCK_PLAYER.initiative >= MOCK_ENEMY.initiative ? 'player' : 'enemy',
  );
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.get<{
          player: Combatant;
          enemy: Combatant;
          skills: Skill[];
        }>('/combat/state');
        if (data) {
          setPlayer(data.player);
          setEnemy(data.enemy);
          setSkills(data.skills);
          setActiveSide(data.player.initiative >= data.enemy.initiative ? 'player' : 'enemy');
        }
      } catch {
        /* use mock */
      }
    })();
  }, []);

  const isOver = useMemo(() => player.hp <= 0 || enemy.hp <= 0, [player.hp, enemy.hp]);

  useEffect(() => {
    if (isOver) {
      const victory = enemy.hp <= 0;
      const payload = {
        victory,
        playerTeam: [{ ...player, reward: victory ? { xp: 220, credits: 340 } : undefined }],
        enemyTeam: [enemy],
      };
      try {
        sessionStorage.setItem('kuarasy.combat.result', JSON.stringify(payload));
      } catch { /* ignore */ }
      const t = setTimeout(() => router.push('/combat/results'), 900);
      return () => clearTimeout(t);
    }
  }, [isOver, enemy, player, router]);

  const appendLog = (line: string) =>
    setLog((l) => [line, ...l].slice(0, 80));

  const applyDamage = (target: Combatant, dmg: number): Combatant => {
    let remaining = dmg;
    let nextShield = target.shield;
    let nextHp = target.hp;
    if (nextShield > 0) {
      const absorbed = Math.min(nextShield, remaining);
      nextShield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) nextHp = Math.max(0, nextHp - remaining);
    return { ...target, hp: nextHp, shield: nextShield };
  };

  const tickCooldowns = () => {
    setCooldowns((cds) =>
      Object.fromEntries(
        Object.entries(cds)
          .map(([id, n]) => [id, n - 1] as const)
          .filter(([, n]) => n > 0),
      ),
    );
  };

  const enemyTurn = () => {
    setAnimating(true);
    setTimeout(() => {
      const roll = Math.floor(Math.random() * 25) + 15;
      setPlayer((p) => {
        const next = applyDamage(p, roll);
        appendLog(`${enemy.name} fires — ${roll} dmg. (Shield ${next.shield}, HP ${next.hp})`);
        return next;
      });
      setActiveSide('player');
      setTurn((t) => t + 1);
      tickCooldowns();
      setAnimating(false);
    }, 700);
  };

  const endPlayerTurn = () => {
    setActiveSide('enemy');
    setTimeout(enemyTurn, 400);
  };

  const useSkill = (skill: Skill) => {
    if (animating || activeSide !== 'player' || isOver) return;
    if (cooldowns[skill.id]) return;

    setAnimating(true);
    setTimeout(() => {
      switch (skill.id) {
        case 'sk-shoot': {
          const dmg = Math.floor(Math.random() * 20) + 18;
          setEnemy((e) => {
            const next = applyDamage(e, dmg);
            appendLog(`You fire Plasma Bolt — ${dmg} dmg. Enemy HP ${next.hp}, Shield ${next.shield}.`);
            return next;
          });
          break;
        }
        case 'sk-rail': {
          const dmg = Math.floor(Math.random() * 25) + 35;
          setEnemy((e) => {
            const next = applyDamage(e, dmg);
            appendLog(`Railgun slug — ${dmg} crushing dmg.`);
            return next;
          });
          break;
        }
        case 'sk-shield': {
          setPlayer((p) => {
            const gained = Math.min(30, p.maxShield - p.shield);
            appendLog(`Shields reinforced +${gained}.`);
            return { ...p, shield: p.shield + gained };
          });
          break;
        }
        case 'sk-heal': {
          setPlayer((p) => {
            const gained = Math.min(25, p.maxHp - p.hp);
            appendLog(`Nanite patch applied +${gained} HP.`);
            return { ...p, hp: p.hp + gained };
          });
          break;
        }
        case 'sk-emp': {
          setEnemy((e) => {
            appendLog(`EMP burst — enemy shields depleted.`);
            return { ...e, shield: 0 };
          });
          break;
        }
        case 'sk-flee': {
          const ok = Math.random() > 0.5;
          appendLog(ok ? 'Disengage successful — warping out.' : 'Disengage failed.');
          if (ok) {
            setTimeout(() => router.push('/navigation'), 500);
          }
          break;
        }
      }

      if (skill.cooldown && skill.cooldown > 0) {
        setCooldowns((cds) => ({ ...cds, [skill.id]: skill.cooldown! }));
      }

      setAnimating(false);
      if (skill.id !== 'sk-flee') endPlayerTurn();
    }, 600);
  };

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      {/* Top HUD */}
      <Panel
        accent="orange"
        style={{ padding: '0.75rem 1rem' }}
        title={
          <span>
            Turn <span className="k-text-solar">{turn}</span> ·{' '}
            <span className={activeSide === 'player' ? 'k-text-plasma' : 'k-text-nebula'}>
              {activeSide === 'player' ? 'YOUR TURN' : 'ENEMY TURN'}
            </span>
          </span>
        }
        actions={
          <span
            style={{
              fontSize: '0.7rem',
              letterSpacing: '0.2em',
              color: 'var(--color-muted)',
              fontFamily: 'var(--font-display)',
            }}
          >
            INIT P{player.initiative} · E{enemy.initiative}
          </span>
        }
      >
        <TurnOrderRibbon
          order={
            player.initiative >= enemy.initiative
              ? [player, enemy]
              : [enemy, player]
          }
          activeSide={activeSide}
        />
      </Panel>

      {/* Arena */}
      <div
        style={{
          display: 'grid',
          gap: '0.75rem',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'stretch',
        }}
      >
        <CombatantSquare combatant={player} side="left" active={activeSide === 'player'} />
        <div
          aria-hidden
          style={{
            display: 'grid',
            placeItems: 'center',
            padding: '0 0.25rem',
          }}
        >
          <div
            style={{
              width: 1,
              height: '100%',
              background:
                'linear-gradient(180deg, transparent, rgba(255,159,28,0.6), transparent)',
            }}
          />
          <div
            className="k-display"
            style={{
              position: 'absolute',
              color: 'var(--color-solar)',
              fontSize: '0.7rem',
              letterSpacing: '0.3em',
              textShadow: 'var(--glow-solar)',
              background: 'var(--color-bg)',
              padding: '0.25rem 0.5rem',
            }}
          >
            VS
          </div>
        </div>
        <CombatantSquare combatant={enemy} side="right" active={activeSide === 'enemy'} />
      </div>

      {/* Log */}
      <Panel title="Combat Log" style={{ maxHeight: 160, overflow: 'hidden' }}>
        <div
          style={{
            maxHeight: 120,
            overflowY: 'auto',
            fontSize: '0.82rem',
            fontFamily: "'JetBrains Mono', monospace",
            display: 'grid',
            gap: 4,
          }}
        >
          {log.map((l, i) => (
            <div
              key={i}
              style={{
                color: i === 0 ? 'var(--color-plasma)' : 'var(--color-muted)',
                opacity: Math.max(0.35, 1 - i * 0.08),
              }}
            >
              &gt; {l}
            </div>
          ))}
        </div>
      </Panel>

      {/* Skill bar */}
      <div
        className="k-panel"
        style={{
          position: 'sticky',
          bottom: 0,
          padding: '0.75rem',
          borderColor: activeSide === 'player' ? 'var(--color-plasma)' : 'rgba(0,194,255,0.2)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gap: '0.5rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))',
          }}
        >
          {skills.map((sk) => {
            const cd = cooldowns[sk.id] ?? 0;
            const disabled =
              cd > 0 || animating || activeSide !== 'player' || isOver;
            return (
              <button
                type="button"
                key={sk.id}
                onClick={() => useSkill(sk)}
                disabled={disabled}
                title={sk.description}
                aria-label={sk.name}
                style={{
                  position: 'relative',
                  padding: '0.6rem 0.3rem',
                  border: '1px solid rgba(0,255,159,0.35)',
                  background: disabled
                    ? 'rgba(255,255,255,0.04)'
                    : 'rgba(0,255,159,0.08)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  color: 'var(--color-white)',
                  transition: '160ms ease',
                  boxShadow: disabled ? 'none' : 'var(--glow-plasma)',
                  opacity: disabled ? 0.55 : 1,
                }}
              >
                <div style={{ fontSize: '1.4rem' }} aria-hidden>
                  {sk.icon}
                </div>
                <div
                  style={{
                    fontSize: '0.65rem',
                    letterSpacing: '0.1em',
                    fontFamily: 'var(--font-display)',
                    textTransform: 'uppercase',
                  }}
                >
                  {sk.name}
                </div>
                {cd > 0 && (
                  <div
                    aria-hidden
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'rgba(5,7,10,0.75)',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--color-solar)',
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.4rem',
                    }}
                  >
                    {cd}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CombatantSquare({
  combatant,
  side,
  active,
}: {
  combatant: Combatant;
  side: 'left' | 'right';
  active: boolean;
}) {
  return (
    <div
      className="k-panel k-scanline"
      style={{
        padding: '0.85rem',
        borderColor: active ? 'var(--color-plasma)' : 'rgba(0,194,255,0.25)',
        boxShadow: active ? 'var(--glow-plasma)' : undefined,
        textAlign: side === 'left' ? 'left' : 'right',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: side === 'left' ? 'row' : 'row-reverse',
          gap: '0.75rem',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <div
          aria-hidden
          style={{
            width: 72,
            height: 72,
            display: 'grid',
            placeItems: 'center',
            fontSize: '2.4rem',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${combatant.isPlayer ? 'var(--color-plasma)' : 'var(--color-shield)'}`,
            background: combatant.isPlayer
              ? 'radial-gradient(circle, rgba(0,255,159,0.25), transparent 70%)'
              : 'radial-gradient(circle, rgba(255,77,109,0.25), transparent 70%)',
            flexShrink: 0,
          }}
        >
          {combatant.portrait ?? '👤'}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: '0.7rem',
              letterSpacing: '0.2em',
              color: combatant.isPlayer ? 'var(--color-plasma)' : 'var(--color-shield)',
              fontFamily: 'var(--font-display)',
            }}
          >
            {combatant.isPlayer ? 'PLAYER' : 'HOSTILE'}
          </div>
          <div
            className="k-display"
            style={{ fontSize: '1.05rem', wordBreak: 'break-word' }}
          >
            {combatant.name}
          </div>
        </div>
      </div>
      <div style={{ display: 'grid', gap: '0.5rem' }}>
        <StatBar value={combatant.shield} max={combatant.maxShield} kind="shield" label="Shield" />
        <StatBar value={combatant.hp} max={combatant.maxHp} kind="hp" label="Hull" />
      </div>
    </div>
  );
}

function TurnOrderRibbon({
  order,
  activeSide,
}: {
  order: Combatant[];
  activeSide: 'player' | 'enemy';
}) {
  return (
    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
      {order.map((c, i) => {
        const isActive =
          (activeSide === 'player' && c.isPlayer) ||
          (activeSide === 'enemy' && !c.isPlayer);
        return (
          <div
            key={c.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.2rem 0.5rem',
              border: `1px solid ${isActive ? 'var(--color-plasma)' : 'rgba(255,255,255,0.15)'}`,
              borderRadius: 999,
              fontSize: '0.75rem',
              background: isActive ? 'rgba(0,255,159,0.1)' : 'transparent',
              color: isActive ? 'var(--color-plasma)' : 'var(--color-muted)',
            }}
          >
            <span>{c.portrait}</span>
            <span className="k-display" style={{ letterSpacing: '0.1em' }}>
              {c.isPlayer ? 'P' : 'E'}
            </span>
            {i < order.length - 1 && (
              <span style={{ marginLeft: 6, opacity: 0.6 }}>→</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
