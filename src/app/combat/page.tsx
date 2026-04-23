'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { StatBar } from '@/components/ui/StatBar';
import { api } from '@/lib/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import type { Combatant, Dungeon, DungeonEncounter, Skill } from '@/types/domain';

const PARTY_BASE: Combatant[] = [
  {
    id: 'p1',
    name: 'Nyx Solari',
    portrait: '🧑‍🚀',
    hp: 200,
    maxHp: 200,
    shield: 100,
    maxShield: 100,
    initiative: 14,
    isPlayer: true,
    isBot: false,
  },
  {
    id: 'p2',
    name: 'ARC-7',
    portrait: '🤖',
    hp: 160,
    maxHp: 160,
    shield: 60,
    maxShield: 60,
    initiative: 11,
    isPlayer: true,
    isBot: true,
  },
];

const BOT_HEAL_COOLDOWN = 2;
const BOT_HEAL_TRIGGER_RATIO = 0.55;
const HEAL_CHARGES_DEFAULT = 2;
const HEAL_HP = 60;
const HEAL_SHIELD = 50;

const SKILLS: Skill[] = [
  { id: 'sk-shoot',  name: 'Plasma Bolt',  icon: '🔥', description: 'Direct damage to target.', cost: 0 },
  { id: 'sk-rail',   name: 'Railgun Slug', icon: '⚡', description: 'High damage to target.', cooldown: 2 },
  { id: 'sk-shield', name: 'Raise Shield', icon: '🛡️', description: 'Restore +30 shield.', cooldown: 3 },
  { id: 'sk-emp',    name: 'EMP Burst',    icon: '💥', description: 'Strip target shield.', cooldown: 4 },
  { id: 'sk-flee',   name: 'Disengage',    icon: '🏃', description: 'Attempt to flee.' },
];

type Phase =
  | 'loading'
  | 'fighting'
  | 'bot_acting'
  | 'enemy_acting'
  | 'cleared'
  | 'defeated';

function portraitFor(code: string, role: string): string {
  if (role === 'boss') return '👹';
  if (code.includes('drone')) return '🪲';
  if (code.includes('stinger')) return '🦂';
  if (code.includes('carapace')) return '🦀';
  if (code.includes('sentry') || code.includes('bot')) return '🤖';
  if (code.includes('worm')) return '🐛';
  return '👾';
}

function encounterToCombatant(enc: DungeonEncounter, index: number): Combatant {
  return {
    id: `e-${index}-${enc.monster_code}`,
    name: enc.name,
    portrait: portraitFor(enc.monster_code, enc.role),
    hp: enc.hp,
    maxHp: enc.hp,
    shield: 0,
    maxShield: 0,
    initiative: enc.role === 'boss' ? 12 : 8 + (index % 3),
    isPlayer: false,
    attack: enc.attack,
  };
}

function applyDamage(c: Combatant, dmg: number): Combatant {
  let remaining = dmg;
  let nextShield = c.shield;
  let nextHp = c.hp;
  if (nextShield > 0) {
    const absorbed = Math.min(nextShield, remaining);
    nextShield -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) nextHp = Math.max(0, nextHp - remaining);
  return { ...c, hp: nextHp, shield: nextShield };
}

function tickCooldowns(cds: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [id, n] of Object.entries(cds)) {
    if (n - 1 > 0) next[id] = n - 1;
  }
  return next;
}

export default function CombatPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<LoadingPanel label="Syncing battlespace…" />}>
        <CombatView />
      </Suspense>
    </ProtectedRoute>
  );
}

function CombatView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser, refreshUser } = useAuth();
  const code = searchParams.get('destination');
  const roomParam = Math.max(0, Number(searchParams.get('room') ?? '0') || 0);

  const [dungeon, setDungeon] = useState<Dungeon | null>(null);
  const [party, setParty] = useState<Combatant[]>([]);
  const [enemies, setEnemies] = useState<Combatant[]>([]);
  const [selectedEnemyId, setSelectedEnemyId] = useState<string | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [queueIdx, setQueueIdx] = useState(0);
  const [round, setRound] = useState(1);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [heals, setHeals] = useState(HEAL_CHARGES_DEFAULT);
  const [phase, setPhase] = useState<Phase>('loading');
  const [log, setLog] = useState<string[]>([]);
  const [animating, setAnimating] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const appendLog = useCallback(
    (line: string) => setLog((l) => [line, ...l].slice(0, 80)),
    [],
  );

  // Refs to expose the latest state to timeout callbacks without rebinding effects.
  const queueRef = useRef(queue);
  const queueIdxRef = useRef(queueIdx);
  const roundRef = useRef(round);
  const cooldownsRef = useRef(cooldowns);
  queueRef.current = queue;
  queueIdxRef.current = queueIdx;
  roundRef.current = round;
  cooldownsRef.current = cooldowns;

  const persistParty = (p: Combatant[]) => {
    try {
      sessionStorage.setItem(
        'kuarasy.combat.party',
        JSON.stringify(p.map((c) => ({ id: c.id, hp: c.hp, shield: c.shield }))),
      );
    } catch { /* ignore */ }
  };

  const persistHeals = (n: number) => {
    try {
      sessionStorage.setItem('kuarasy.combat.heals', String(n));
    } catch { /* ignore */ }
  };

  /** Advance to the next alive actor in the queue. Called with the latest
   * party/enemy arrays so win/loss checks see post-action state. */
  const advanceQueue = useCallback(
    (currentParty: Combatant[], currentEnemies: Combatant[]) => {
      const all = [...currentParty, ...currentEnemies];
      const q = queueRef.current;
      let idx = queueIdxRef.current;
      let r = roundRef.current;
      let cds = cooldownsRef.current;

      for (let i = 0; i < q.length * 2; i++) {
        idx = (idx + 1) % q.length;
        if (idx === 0) {
          r += 1;
          cds = tickCooldowns(cds);
        }
        const actor = all.find((c) => c.id === q[idx]);
        if (actor && actor.hp > 0) break;
      }

      setQueueIdx(idx);
      setRound(r);
      setCooldowns(cds);

      const actor = all.find((c) => c.id === q[idx]);
      if (!actor) {
        setPhase('fighting');
        return;
      }
      if (actor.isPlayer && !actor.isBot) {
        setPhase('fighting');
      } else if (actor.isPlayer && actor.isBot) {
        setPhase('bot_acting');
        scheduleBotTurn(actor.id, currentParty, currentEnemies);
      } else {
        setPhase('enemy_acting');
        scheduleEnemyTurn(actor.id, currentParty, currentEnemies);
      }
    },
    // scheduleEnemyTurn / scheduleBotTurn are defined below and use refs; intentionally stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const resolveTurn = useCallback(
    (nextParty: Combatant[], nextEnemies: Combatant[]) => {
      persistParty(nextParty);
      const enemiesDead = nextEnemies.every((e) => e.hp <= 0);
      const partyDead = nextParty.every((p) => p.hp <= 0);
      if (enemiesDead) {
        appendLog('Room cleared. Hostiles down.');
        setPhase('cleared');
        return;
      }
      if (partyDead) {
        appendLog('Party disabled. Ship going dark.');
        setPhase('defeated');
        return;
      }
      advanceQueue(nextParty, nextEnemies);
    },
    [advanceQueue, appendLog],
  );

  function scheduleBotTurn(
    actorId: string,
    currentParty: Combatant[],
    currentEnemies: Combatant[],
  ) {
    setTimeout(() => {
      const bot = currentParty.find((p) => p.id === actorId);
      if (!bot || bot.hp <= 0) {
        resolveTurn(currentParty, currentEnemies);
        return;
      }

      const aliveAllies = currentParty.filter((p) => p.hp > 0);
      const weakestAlly = [...aliveAllies].sort(
        (a, b) => a.hp / a.maxHp - b.hp / b.maxHp,
      )[0];
      const healReady = (cooldownsRef.current[`${bot.id}:heal`] ?? 0) <= 0;
      const healNeeded =
        !!weakestAlly && weakestAlly.hp / weakestAlly.maxHp < BOT_HEAL_TRIGGER_RATIO;

      let nextParty = currentParty;
      let nextEnemies = currentEnemies;

      if (healReady && healNeeded && weakestAlly) {
        const hpGain = Math.min(50, weakestAlly.maxHp - weakestAlly.hp);
        const shieldGain = Math.min(25, weakestAlly.maxShield - weakestAlly.shield);
        nextParty = currentParty.map((p) =>
          p.id === weakestAlly.id
            ? {
                ...p,
                hp: p.hp + hpGain,
                shield: p.shield + shieldGain,
              }
            : p,
        );
        appendLog(
          `${bot.name} deploys Medi-Drone on ${weakestAlly.name} — +${hpGain} HP, +${shieldGain} shield.`,
        );
        setCooldowns((cds) => ({ ...cds, [`${bot.id}:heal`]: BOT_HEAL_COOLDOWN }));
      } else {
        const aliveEnemies = currentEnemies.filter((e) => e.hp > 0);
        if (aliveEnemies.length === 0) {
          resolveTurn(currentParty, currentEnemies);
          return;
        }
        const target = [...aliveEnemies].sort((a, b) => a.hp - b.hp)[0];
        const dmg = 18 + Math.floor(Math.random() * 12);
        nextEnemies = currentEnemies.map((e) =>
          e.id === target.id ? applyDamage(e, dmg) : e,
        );
        const struck = nextEnemies.find((e) => e.id === target.id)!;
        appendLog(
          `${bot.name} → Laser Volley on ${target.name} — ${dmg} dmg. (HP ${struck.hp})`,
        );
      }

      setParty(nextParty);
      setEnemies(nextEnemies);
      resolveTurn(nextParty, nextEnemies);
    }, 650);
  }

  function scheduleEnemyTurn(
    actorId: string,
    currentParty: Combatant[],
    currentEnemies: Combatant[],
  ) {
    setTimeout(() => {
      const enemy = currentEnemies.find((e) => e.id === actorId);
      if (!enemy || enemy.hp <= 0) {
        resolveTurn(currentParty, currentEnemies);
        return;
      }
      const alive = currentParty.filter((p) => p.hp > 0);
      if (alive.length === 0) {
        resolveTurn(currentParty, currentEnemies);
        return;
      }
      const target = alive[Math.floor(Math.random() * alive.length)];
      const baseAttack = enemy.attack ?? 8;
      const variance = Math.floor(Math.random() * 5) - 1;
      const dmg = Math.max(
        1,
        baseAttack + variance + Math.floor(Math.random() * Math.max(2, baseAttack / 2)),
      );
      const nextParty = currentParty.map((p) =>
        p.id === target.id ? applyDamage(p, dmg) : p,
      );
      const struck = nextParty.find((p) => p.id === target.id)!;
      setParty(nextParty);
      appendLog(
        `${enemy.name} strikes ${target.name} — ${dmg} dmg. (Shield ${struck.shield}, HP ${struck.hp})`,
      );
      resolveTurn(nextParty, currentEnemies);
    }, 650);
  }

  // Boot / re-boot on dungeon or room change.
  useEffect(() => {
    if (!code) {
      router.push('/navigation');
      return;
    }
    let cancelled = false;

    (async () => {
      let d: Dungeon | null = null;
      try {
        const raw = sessionStorage.getItem('kuarasy.combat.dungeon');
        if (raw) {
          const cached = JSON.parse(raw) as Dungeon;
          if (cached && cached.code === code) d = cached;
        }
      } catch { /* ignore */ }
      if (!d) {
        try {
          const list = await api.get<Dungeon[]>('/combat/dungeons');
          d = list.find((x) => x.code === code) ?? null;
          if (d) {
            try {
              sessionStorage.setItem('kuarasy.combat.dungeon', JSON.stringify(d));
            } catch { /* ignore */ }
          }
        } catch { /* ignore */ }
      }

      if (cancelled) return;
      if (!d) {
        router.push('/navigation');
        return;
      }

      const room = d.rooms[roomParam];
      if (!room) {
        router.replace(`/dungeons/${encodeURIComponent(d.code)}`);
        return;
      }

      let partyState: Combatant[] = PARTY_BASE.map((p) => ({ ...p }));
      try {
        const raw = sessionStorage.getItem('kuarasy.combat.party');
        if (raw) {
          const saved = JSON.parse(raw) as Array<{ id: string; hp: number; shield: number }>;
          partyState = PARTY_BASE.map((base) => {
            const match = saved.find((s) => s.id === base.id);
            if (!match) return { ...base };
            return {
              ...base,
              hp: clamp(match.hp, 0, base.maxHp),
              shield: clamp(match.shield, 0, base.maxShield),
            };
          });
        }
      } catch { /* ignore */ }

      let healCount = HEAL_CHARGES_DEFAULT;
      try {
        const h = sessionStorage.getItem('kuarasy.combat.heals');
        if (h !== null) healCount = Math.max(0, Number(h) || 0);
      } catch { /* ignore */ }

      const freshParty = partyState;
      const freshEnemies = room.encounters.map((e, i) => encounterToCombatant(e, i));
      const all = [...freshParty, ...freshEnemies];
      const orderedIds = [...all]
        .sort((a, b) => b.initiative - a.initiative)
        .map((c) => c.id);

      setDungeon(d);
      setParty(freshParty);
      setEnemies(freshEnemies);
      setSelectedEnemyId(freshEnemies.find((e) => e.hp > 0)?.id ?? null);
      setQueue(orderedIds);
      setQueueIdx(0);
      setRound(1);
      setCooldowns({});
      setHeals(healCount);
      setLog([
        `Room ${room.room_number} — ${freshEnemies.length} hostile${
          freshEnemies.length === 1 ? '' : 's'
        } detected.`,
      ]);

      // Manually sync refs before scheduling since the state setters above
      // haven't flushed yet when we call scheduleEnemyTurn.
      queueRef.current = orderedIds;
      queueIdxRef.current = 0;
      roundRef.current = 1;
      cooldownsRef.current = {};

      const firstActor = all.find((c) => c.id === orderedIds[0]);
      if (!firstActor) {
        setPhase('fighting');
      } else if (firstActor.isPlayer && !firstActor.isBot) {
        setPhase('fighting');
      } else if (firstActor.isPlayer && firstActor.isBot) {
        setPhase('bot_acting');
        scheduleBotTurn(firstActor.id, freshParty, freshEnemies);
      } else {
        setPhase('enemy_acting');
        scheduleEnemyTurn(firstActor.id, freshParty, freshEnemies);
      }
    })();

    return () => {
      cancelled = true;
    };
    // scheduleEnemyTurn is defined in the same component and references refs;
    // re-booting is tied to dungeon code + current room only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, roomParam]);

  const useSkill = (skill: Skill) => {
    if (phase !== 'fighting' || animating) return;
    if (cooldowns[skill.id]) return;
    const player = party[0];
    if (!player) return;

    setAnimating(true);
    setTimeout(() => {
      let nextParty = party;
      let nextEnemies = enemies;
      let didAct = true;

      const aliveSelected =
        selectedEnemyId && enemies.find((e) => e.id === selectedEnemyId && e.hp > 0);
      const targetId = aliveSelected
        ? selectedEnemyId
        : enemies.find((e) => e.hp > 0)?.id ?? null;

      switch (skill.id) {
        case 'sk-shoot': {
          if (!targetId) { didAct = false; break; }
          const dmg = 18 + Math.floor(Math.random() * 20);
          nextEnemies = enemies.map((e) =>
            e.id === targetId ? applyDamage(e, dmg) : e,
          );
          const t = nextEnemies.find((e) => e.id === targetId)!;
          appendLog(`Plasma Bolt → ${t.name} — ${dmg} dmg. (HP ${t.hp})`);
          break;
        }
        case 'sk-rail': {
          if (!targetId) { didAct = false; break; }
          const dmg = 35 + Math.floor(Math.random() * 25);
          nextEnemies = enemies.map((e) =>
            e.id === targetId ? applyDamage(e, dmg) : e,
          );
          const t = nextEnemies.find((e) => e.id === targetId)!;
          appendLog(`Railgun Slug → ${t.name} — ${dmg} crushing dmg.`);
          break;
        }
        case 'sk-shield': {
          const gained = Math.min(30, player.maxShield - player.shield);
          nextParty = [{ ...player, shield: player.shield + gained }];
          appendLog(`Shields reinforced +${gained}.`);
          break;
        }
        case 'sk-emp': {
          if (!targetId) { didAct = false; break; }
          nextEnemies = enemies.map((e) =>
            e.id === targetId ? { ...e, shield: 0 } : e,
          );
          const t = nextEnemies.find((e) => e.id === targetId)!;
          appendLog(`EMP burst → ${t.name} shields depleted.`);
          break;
        }
        case 'sk-flee': {
          const ok = Math.random() > 0.5;
          appendLog(ok ? 'Disengage successful — warping out.' : 'Disengage failed.');
          setAnimating(false);
          if (ok) {
            persistParty(party);
            setTimeout(() => router.push('/navigation'), 400);
            return;
          }
          break;
        }
      }

      if (!didAct) {
        setAnimating(false);
        return;
      }

      if (skill.cooldown && skill.cooldown > 0) {
        setCooldowns((cds) => ({ ...cds, [skill.id]: skill.cooldown! }));
      }

      setParty(nextParty);
      setEnemies(nextEnemies);

      const alive = nextEnemies.find((e) => e.id === selectedEnemyId && e.hp > 0);
      if (!alive) {
        setSelectedEnemyId(nextEnemies.find((e) => e.hp > 0)?.id ?? null);
      }
      setAnimating(false);
      resolveTurn(nextParty, nextEnemies);
    }, 400);
  };

  const useHealKit = () => {
    if (phase !== 'cleared' || heals <= 0) return;
    const alive = party.filter((p) => p.hp > 0);
    if (alive.length === 0) return;
    const target = [...alive].sort(
      (a, b) => a.hp / a.maxHp - b.hp / b.maxHp,
    )[0];
    const hpGain = Math.min(HEAL_HP, target.maxHp - target.hp);
    const shieldGain = Math.min(HEAL_SHIELD, target.maxShield - target.shield);
    if (hpGain + shieldGain <= 0) {
      appendLog('Party already at full integrity — kit preserved.');
      return;
    }
    const nextParty = party.map((p) =>
      p.id === target.id
        ? { ...p, hp: p.hp + hpGain, shield: p.shield + shieldGain }
        : p,
    );
    setParty(nextParty);
    persistParty(nextParty);
    const remaining = heals - 1;
    setHeals(remaining);
    persistHeals(remaining);
    appendLog(
      `Nanite Kit applied to ${target.name} — +${hpGain} HP, +${shieldGain} shield.`,
    );
  };

  const goNextRoom = () => {
    if (!dungeon) return;
    const nextRoomIdx = roomParam + 1;
    if (nextRoomIdx >= dungeon.rooms.length) {
      claimVictory();
      return;
    }
    router.push(
      `/combat?destination=${encodeURIComponent(dungeon.code)}&room=${nextRoomIdx}`,
    );
  };

  const claimVictory = async () => {
    if (!dungeon || claiming) return;
    setClaiming(true);
    const credits = dungeon.money_reward;
    const points = 150 + dungeon.min_level * 60;
    const payload = {
      dungeonCode: dungeon.code,
      credits,
      points,
      roomsCleared: dungeon.rooms.length,
    };

    if (user) {
      const nextMoney = user.money + credits;
      const nextPoints = user.points + points;
      try {
        await api.patch('/player/me', { money: nextMoney, points: nextPoints });
        await refreshUser();
      } catch {
        // Server didn't accept the update — keep the UX consistent with an
        // optimistic local update. Next /auth/me refresh will reconcile.
        setUser({ ...user, money: nextMoney, points: nextPoints });
      }
    }

    try {
      sessionStorage.setItem('kuarasy.combat.result', JSON.stringify(payload));
    } catch { /* ignore */ }
    router.push(`/dungeons/${encodeURIComponent(dungeon.code)}?cleared=1`);
  };

  const returnToBase = () => {
    try {
      sessionStorage.removeItem('kuarasy.combat.party');
      sessionStorage.removeItem('kuarasy.combat.heals');
      sessionStorage.removeItem('kuarasy.combat.result');
    } catch { /* ignore */ }
    router.push('/navigation');
  };

  if (phase === 'loading' || !dungeon) {
    return <LoadingPanel label="Syncing battlespace…" />;
  }

  const currentRoom = dungeon.rooms[roomParam];
  if (!currentRoom) return <LoadingPanel label="Room not found." />;

  const activeActorId = queue[queueIdx];
  const isLastRoom = roomParam + 1 >= dungeon.rooms.length;
  const canAct = phase === 'fighting' && !animating;

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <Panel
        accent="orange"
        style={{ padding: '0.75rem 1rem' }}
        title={
          <span>
            Round <span className="k-text-solar">{round}</span> ·{' '}
            <span
              className={
                phase === 'fighting'
                  ? 'k-text-plasma'
                  : phase === 'bot_acting'
                    ? 'k-text-nebula'
                    : phase === 'enemy_acting'
                      ? 'k-text-solar'
                      : 'k-text-muted'
              }
            >
              {phase === 'fighting'
                ? 'YOUR TURN'
                : phase === 'bot_acting'
                  ? `${botDisplayName(party)} TURN`
                  : phase === 'enemy_acting'
                    ? 'ENEMY TURN'
                    : phase === 'cleared'
                      ? 'ROOM CLEARED'
                      : phase === 'defeated'
                        ? 'DEFEATED'
                        : '—'}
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
            {dungeon.name.toUpperCase()} · ROOM {currentRoom.room_number}/{dungeon.rooms.length}
          </span>
        }
      >
        <TurnOrderRibbon
          queue={queue}
          party={party}
          enemies={enemies}
          activeId={activeActorId}
        />
      </Panel>

      <Arena
        party={party}
        enemies={enemies}
        selectedEnemyId={selectedEnemyId}
        activeId={activeActorId}
        onSelectEnemy={(id) => {
          if (!canAct) return;
          const e = enemies.find((x) => x.id === id);
          if (!e || e.hp <= 0) return;
          setSelectedEnemyId(id);
        }}
      />

      {phase === 'cleared' && (
        <RoomClearedPanel
          isLastRoom={isLastRoom}
          heals={heals}
          claiming={claiming}
          onHeal={useHealKit}
          onContinue={goNextRoom}
        />
      )}

      {phase === 'defeated' && (
        <Panel accent="orange" style={{ textAlign: 'center', padding: '1.25rem' }}>
          <div
            className="k-display"
            style={{ color: 'var(--color-shield)', letterSpacing: '0.3em', fontSize: '0.75rem' }}
          >
            ⟡ SHIP DISABLED ⟡
          </div>
          <h2 className="k-display" style={{ fontSize: '1.6rem', margin: '0.5rem 0 1rem' }}>
            You were defeated in Room {currentRoom.room_number}.
          </h2>
          <Button variant="cta" icon="🏠" onClick={returnToBase}>
            Return to Base
          </Button>
        </Panel>
      )}

      <Panel title="Combat Log" style={{ maxHeight: 180, overflow: 'hidden' }}>
        <div
          style={{
            maxHeight: 140,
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

      {(phase === 'fighting' || phase === 'bot_acting' || phase === 'enemy_acting') && (
        <div
          className="k-panel"
          style={{
            position: 'sticky',
            bottom: 0,
            padding: '0.75rem',
            borderColor: canAct ? 'var(--color-plasma)' : 'rgba(0,194,255,0.2)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gap: '0.5rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))',
            }}
          >
            {SKILLS.map((sk) => {
              const cd = cooldowns[sk.id] ?? 0;
              const disabled = cd > 0 || !canAct;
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
      )}
    </div>
  );
}

function Arena({
  party,
  enemies,
  selectedEnemyId,
  activeId,
  onSelectEnemy,
}: {
  party: Combatant[];
  enemies: Combatant[];
  selectedEnemyId: string | null;
  activeId: string | undefined;
  onSelectEnemy: (id: string) => void;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gap: '0.75rem',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'start',
      }}
    >
      <div style={{ display: 'grid', gap: '0.6rem' }}>
        {party.map((p) => (
          <CombatantSquare
            key={p.id}
            combatant={p}
            side="left"
            active={p.id === activeId}
          />
        ))}
      </div>
      <div
        aria-hidden
        style={{
          display: 'grid',
          placeItems: 'center',
          padding: '0 0.25rem',
          position: 'relative',
          minHeight: 80,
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
      <div style={{ display: 'grid', gap: '0.6rem' }}>
        {enemies.map((e) => (
          <CombatantSquare
            key={e.id}
            combatant={e}
            side="right"
            active={e.id === activeId}
            selected={e.id === selectedEnemyId}
            onClick={e.hp > 0 ? () => onSelectEnemy(e.id) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

function CombatantSquare({
  combatant,
  side,
  active,
  selected,
  onClick,
}: {
  combatant: Combatant;
  side: 'left' | 'right';
  active: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const dead = combatant.hp <= 0;
  const borderColor = dead
    ? 'rgba(255,255,255,0.12)'
    : selected
      ? 'var(--color-solar)'
      : active
        ? 'var(--color-plasma)'
        : 'rgba(0,194,255,0.25)';
  const boxShadow = selected
    ? 'var(--glow-solar)'
    : active
      ? 'var(--glow-plasma)'
      : undefined;
  const content = (
    <>
      <div
        style={{
          display: 'flex',
          flexDirection: side === 'left' ? 'row' : 'row-reverse',
          gap: '0.6rem',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <div
          aria-hidden
          style={{
            width: 54,
            height: 54,
            display: 'grid',
            placeItems: 'center',
            fontSize: '1.9rem',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${
              combatant.isPlayer ? 'var(--color-plasma)' : 'var(--color-shield)'
            }`,
            background: combatant.isPlayer
              ? 'radial-gradient(circle, rgba(0,255,159,0.25), transparent 70%)'
              : 'radial-gradient(circle, rgba(255,77,109,0.25), transparent 70%)',
            flexShrink: 0,
            filter: dead ? 'grayscale(1) opacity(0.45)' : undefined,
          }}
        >
          {dead ? '☠️' : combatant.portrait ?? '👤'}
        </div>
        <div style={{ minWidth: 0, flex: 1, textAlign: side === 'left' ? 'left' : 'right' }}>
          <div
            style={{
              fontSize: '0.65rem',
              letterSpacing: '0.2em',
              color: combatant.isPlayer ? 'var(--color-plasma)' : 'var(--color-shield)',
              fontFamily: 'var(--font-display)',
            }}
          >
            {combatant.isPlayer ? 'ALLY' : 'HOSTILE'}
            {active && !dead ? ' · ACTING' : ''}
            {selected && !dead && !combatant.isPlayer ? ' · TARGET' : ''}
          </div>
          <div
            className="k-display"
            style={{ fontSize: '0.95rem', wordBreak: 'break-word' }}
          >
            {combatant.name}
          </div>
        </div>
      </div>
      <div style={{ display: 'grid', gap: '0.4rem' }}>
        {combatant.maxShield > 0 && (
          <StatBar value={combatant.shield} max={combatant.maxShield} kind="shield" label="Shield" />
        )}
        <StatBar value={combatant.hp} max={combatant.maxHp} kind="hp" label="Hull" />
      </div>
    </>
  );

  const style = {
    padding: '0.75rem',
    borderColor,
    boxShadow,
    cursor: onClick ? 'pointer' : 'default',
    transition: '160ms ease',
    opacity: dead ? 0.55 : 1,
  } as const;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="k-panel k-scanline"
        aria-pressed={selected}
        style={{
          ...style,
          textAlign: 'left',
          color: 'var(--color-white)',
          background: 'transparent',
        }}
      >
        {content}
      </button>
    );
  }
  return (
    <div className="k-panel k-scanline" style={style}>
      {content}
    </div>
  );
}

function TurnOrderRibbon({
  queue,
  party,
  enemies,
  activeId,
}: {
  queue: string[];
  party: Combatant[];
  enemies: Combatant[];
  activeId: string | undefined;
}) {
  const lookup = new Map<string, Combatant>();
  for (const c of [...party, ...enemies]) lookup.set(c.id, c);
  return (
    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
      {queue.map((id, i) => {
        const c = lookup.get(id);
        if (!c) return null;
        const dead = c.hp <= 0;
        const isActive = id === activeId;
        return (
          <div
            key={id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.2rem 0.5rem',
              border: `1px solid ${
                isActive ? 'var(--color-plasma)' : 'rgba(255,255,255,0.15)'
              }`,
              borderRadius: 999,
              fontSize: '0.72rem',
              background: isActive ? 'rgba(0,255,159,0.1)' : 'transparent',
              color: isActive
                ? 'var(--color-plasma)'
                : dead
                  ? 'rgba(255,255,255,0.25)'
                  : 'var(--color-muted)',
              textDecoration: dead ? 'line-through' : 'none',
            }}
          >
            <span>{dead ? '☠️' : c.portrait}</span>
            <span className="k-display" style={{ letterSpacing: '0.1em' }}>
              {!c.isPlayer ? `E${i}` : c.isBot ? 'BOT' : 'YOU'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function RoomClearedPanel({
  isLastRoom,
  heals,
  claiming,
  onHeal,
  onContinue,
}: {
  isLastRoom: boolean;
  heals: number;
  claiming: boolean;
  onHeal: () => void;
  onContinue: () => void;
}) {
  return (
    <Panel
      accent="plasma"
      scanline
      style={{ padding: '1.25rem' }}
      title={
        <span>
          <span className="k-text-plasma">Room Cleared</span>
          {isLastRoom && <span className="k-text-solar"> · Dungeon almost done</span>}
        </span>
      }
    >
      <p
        className="k-text-muted"
        style={{ margin: '0 0 1rem', fontSize: '0.9rem' }}
      >
        {isLastRoom
          ? 'Final room secured. Claim the dungeon reward before warping out.'
          : 'Patch up if you need to, then push into the next room.'}
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Button
          variant="ghost"
          icon="🧬"
          disabled={heals <= 0 || claiming}
          onClick={onHeal}
        >
          Nanite Kit ({heals})
        </Button>
        <Button
          variant="cta"
          icon={isLastRoom ? '🏆' : '➡️'}
          disabled={claiming}
          onClick={onContinue}
        >
          {isLastRoom
            ? claiming
              ? 'Claiming…'
              : 'Claim Reward'
            : 'Next Room'}
        </Button>
      </div>
    </Panel>
  );
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <Panel accent="blue" scanline>
      <div className="k-pulse k-text-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
        {label}
      </div>
    </Panel>
  );
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function botDisplayName(party: Combatant[]): string {
  const bot = party.find((p) => p.isBot);
  return (bot?.name ?? 'ALLY').toUpperCase();
}
