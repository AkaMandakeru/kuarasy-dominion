'use client';

import { useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { StatBar } from '@/components/ui/StatBar';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { api } from '@/lib/apiClient';
import type { Ship, ShipItem, ShipModel, ShipPartType } from '@/types/domain';

const PART_ICON: Record<ShipPartType, string> = {
  gun: '🔫',
  shield: '🛡️',
  cargo: '📦',
  engine: '🚀',
  core: '⚛️',
};

const PART_LABEL: Record<ShipPartType, string> = {
  gun: 'Gun',
  shield: 'Shield',
  cargo: 'Cargo',
  engine: 'Engine',
  core: 'Core',
};

const MOCK_SHIP: Ship = {
  id: 's1',
  name: 'Drake-01',
  hp: 180,
  maxHp: 240,
  shield: 80,
  maxShield: 120,
  model: {
    id: 'm1',
    code: '1-A',
    name: 'Recon Frigate',
    tier: 1,
    slots: [
      { id: 'sl1', type: 'gun',    equippedItemId: 'i1' },
      { id: 'sl2', type: 'gun',    equippedItemId: undefined },
      { id: 'sl3', type: 'shield', equippedItemId: 'i3' },
    ],
  },
};

const MOCK_ITEMS: ShipItem[] = [
  { id: 'i1', name: 'Plasma Lance MK-I', type: 'gun',    rarity: 'uncommon', bonuses: { attack: 8 } },
  { id: 'i2', name: 'Railgun "Scorch"',  type: 'gun',    rarity: 'rare',     bonuses: { attack: 12, accuracy: 3 } },
  { id: 'i3', name: 'Kite Barrier',       type: 'shield', rarity: 'common',   bonuses: { shield: 40 } },
  { id: 'i4', name: 'Aegis-IV Shield',    type: 'shield', rarity: 'epic',     bonuses: { shield: 90, regen: 2 } },
  { id: 'i5', name: 'Drift Cargo Rack',   type: 'cargo',  rarity: 'common',   bonuses: { cargo: 25 } },
];

const MOCK_MODELS: ShipModel[] = [
  {
    id: 'm1',
    code: '1-A',
    name: 'Recon Frigate',
    tier: 1,
    price: 0,
    slots: [
      { id: 'a', type: 'gun' },
      { id: 'b', type: 'gun' },
      { id: 'c', type: 'shield' },
    ],
  },
  {
    id: 'm2',
    code: '1-B',
    name: 'Hauler',
    tier: 1,
    price: 4200,
    slots: [
      { id: 'a', type: 'gun' },
      { id: 'b', type: 'gun' },
      { id: 'c', type: 'shield' },
      { id: 'd', type: 'cargo' },
    ],
  },
  {
    id: 'm3',
    code: '2-A',
    name: 'Strike Cruiser',
    tier: 2,
    price: 9800,
    slots: [
      { id: 'a', type: 'gun' },
      { id: 'b', type: 'gun' },
      { id: 'c', type: 'gun' },
      { id: 'd', type: 'shield' },
      { id: 'e', type: 'shield' },
      { id: 'f', type: 'engine' },
    ],
  },
];

export default function ShipPage() {
  return (
    <ProtectedRoute>
      <ShipView />
    </ProtectedRoute>
  );
}

function ShipView() {
  const [ship, setShip] = useState<Ship | null>(null);
  const [items, setItems] = useState<ShipItem[]>([]);
  const [models, setModels] = useState<ShipModel[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [s, inv, shop] = await Promise.all([
          api.get<Ship>('/ships/active').catch(() => null),
          api.get<ShipItem[]>('/ship-items').catch(() => null),
          api.get<ShipModel[]>('/ships/shop').catch(() => null),
        ]);
        setShip(s ?? MOCK_SHIP);
        setItems(inv && inv.length ? inv : MOCK_ITEMS);
        setModels(shop && shop.length ? shop : MOCK_MODELS);
      } catch {
        setShip(MOCK_SHIP);
        setItems(MOCK_ITEMS);
        setModels(MOCK_MODELS);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const activeSlot = useMemo(
    () => ship?.model.slots.find((s) => s.id === activeSlotId) ?? null,
    [ship, activeSlotId],
  );

  const itemsForActive = useMemo(() => {
    if (!activeSlot) return [];
    const equippedElsewhere = new Set(
      ship?.model.slots
        .filter((s) => s.id !== activeSlot.id && s.equippedItemId)
        .map((s) => s.equippedItemId) ?? [],
    );
    return items.filter(
      (it) => it.type === activeSlot.type && !equippedElsewhere.has(it.id),
    );
  }, [items, activeSlot, ship]);

  const equipItem = (slotId: string, itemId: string | null) => {
    if (!ship) return;
    setShip({
      ...ship,
      model: {
        ...ship.model,
        slots: ship.model.slots.map((s) =>
          s.id === slotId ? { ...s, equippedItemId: itemId ?? undefined } : s,
        ),
      },
    });
    api.put(`/ships/${ship.id}/slots/${slotId}`, { itemId }).catch(() => {});
    flash(itemId ? 'Module locked in.' : 'Slot cleared.');
  };

  const purchaseShip = (model: ShipModel) => {
    flash(`Purchase order submitted: ${model.name}`);
    api.post('/ships/purchase', { modelId: model.id }).catch(() => {});
  };

  const switchShip = (model: ShipModel) => {
    if (!ship) return;
    setShip({
      ...ship,
      model: { ...model, slots: model.slots.map((s) => ({ ...s, equippedItemId: undefined })) },
      name: ship.name,
    });
    flash(`Switched to ${model.name}.`);
    api.post('/ships/switch', { modelId: model.id }).catch(() => {});
  };

  if (loading || !ship) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }} className="k-pulse k-text-muted">
        Loading hangar…
      </div>
    );
  }

  // Compute aggregated bonuses for the active config
  const totalBonuses = ship.model.slots.reduce<Record<string, number>>((acc, s) => {
    const it = items.find((i) => i.id === s.equippedItemId);
    if (it) {
      for (const [k, v] of Object.entries(it.bonuses)) {
        acc[k] = (acc[k] ?? 0) + v;
      }
    }
    return acc;
  }, {});

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="SHIP MANAGEMENT"
        title={`${ship.name} · ${ship.model.name}`}
        desc={`Model ${ship.model.code} · ${ship.model.slots.length} hardpoints`}
      />

      {toast && <Toast msg={toast} />}

      <div
        style={{
          display: 'grid',
          gap: '1.25rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        }}
      >
        <Panel accent="blue" title="Hull Status">
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <StatBar value={ship.hp} max={ship.maxHp} kind="hp" label="Hull" />
            <StatBar value={ship.shield} max={ship.maxShield} kind="shield" label="Shield" />
          </div>

          <div
            style={{
              marginTop: '1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '0.5rem',
            }}
          >
            {Object.entries(totalBonuses).length === 0 ? (
              <div className="k-text-muted" style={{ gridColumn: '1/-1', fontSize: '0.85rem' }}>
                No modules equipped.
              </div>
            ) : (
              Object.entries(totalBonuses).map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    border: '1px solid rgba(0,194,255,0.25)',
                    padding: '0.4rem 0.6rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.8rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span
                    style={{
                      color: 'var(--color-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.12em',
                      fontSize: '0.7rem',
                    }}
                  >
                    {k}
                  </span>
                  <span className="k-text-plasma k-mono">+{v}</span>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel title="Hardpoints" actions={
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '0.7rem',
              color: 'var(--color-muted)',
              letterSpacing: '0.18em',
            }}
          >
            TAP A SLOT
          </span>
        }>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.6rem',
            }}
          >
            {ship.model.slots.map((slot, idx) => {
              const item = items.find((i) => i.id === slot.equippedItemId);
              const active = slot.id === activeSlotId;
              return (
                <button
                  type="button"
                  key={slot.id}
                  onClick={() => setActiveSlotId(active ? null : slot.id)}
                  style={{
                    border: `1px solid ${active ? 'var(--color-plasma)' : 'rgba(0,194,255,0.25)'}`,
                    background: active ? 'rgba(0,255,159,0.08)' : 'rgba(5,7,10,0.5)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.75rem 0.5rem',
                    cursor: 'pointer',
                    boxShadow: active ? 'var(--glow-plasma)' : undefined,
                    transition: '160ms ease',
                    textAlign: 'center',
                    color: 'var(--color-white)',
                  }}
                >
                  <div style={{ fontSize: '1.8rem' }} aria-hidden>
                    {PART_ICON[slot.type]}
                  </div>
                  <div
                    className="k-display"
                    style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}
                  >
                    {PART_LABEL[slot.type]} · {idx + 1}
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: '0.75rem',
                      color: item ? 'var(--color-plasma)' : 'var(--color-muted)',
                      minHeight: 18,
                    }}
                  >
                    {item ? item.name : '— empty —'}
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* Module Loadout */}
      <Panel
        accent="orange"
        title={activeSlot ? `Compatible ${PART_LABEL[activeSlot.type]} modules` : 'Inventory'}
      >
        {!activeSlot ? (
          <p className="k-text-muted">Select a hardpoint above to swap its module.</p>
        ) : itemsForActive.length === 0 ? (
          <p className="k-text-muted">No compatible modules in your inventory.</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gap: '0.6rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            }}
          >
            {activeSlot.equippedItemId && (
              <button
                type="button"
                onClick={() => equipItem(activeSlot.id, null)}
                style={{
                  border: '1px dashed rgba(255,77,109,0.6)',
                  background: 'rgba(255,77,109,0.06)',
                  color: 'var(--color-shield)',
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  fontSize: '0.8rem',
                }}
              >
                ✕ Unequip current
              </button>
            )}
            {itemsForActive.map((item) => {
              const equipped = activeSlot.equippedItemId === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => !equipped && equipItem(activeSlot.id, item.id)}
                  disabled={equipped}
                  style={{
                    textAlign: 'left',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${equipped ? 'var(--color-plasma)' : 'rgba(0,194,255,0.25)'}`,
                    background: equipped ? 'rgba(0,255,159,0.08)' : 'rgba(5,7,10,0.5)',
                    cursor: equipped ? 'default' : 'pointer',
                    color: 'var(--color-white)',
                    opacity: equipped ? 0.9 : 1,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ fontSize: '1.4rem' }} aria-hidden>
                      {PART_ICON[item.type]}
                    </span>
                    <RarityBadge rarity={item.rarity} />
                  </div>
                  <div className="k-display" style={{ fontSize: '0.9rem' }}>
                    {item.name}
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.35rem',
                    }}
                  >
                    {Object.entries(item.bonuses).map(([k, v]) => (
                      <span
                        key={k}
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.12rem 0.45rem',
                          borderRadius: 999,
                          background: 'rgba(0,255,159,0.12)',
                          color: 'var(--color-plasma)',
                          border: '1px solid rgba(0,255,159,0.25)',
                        }}
                      >
                        {k} +{v}
                      </span>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: '0.72rem',
                      letterSpacing: '0.14em',
                      color: equipped ? 'var(--color-plasma)' : 'var(--color-muted)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {equipped ? '● Equipped' : 'Tap to equip'}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Shipyard */}
      <Panel title="Shipyard — Acquire or Switch Ship">
        <div
          style={{
            display: 'grid',
            gap: '0.75rem',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          }}
        >
          {models.map((m) => {
            const isActive = m.id === ship.model.id;
            return (
              <div
                key={m.id}
                className="k-panel"
                style={{
                  padding: '1rem',
                  borderColor: isActive ? 'var(--color-plasma)' : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}
                >
                  <span
                    className="k-display"
                    style={{ fontSize: '0.75rem', color: 'var(--color-nebula)' }}
                  >
                    MODEL {m.code}
                  </span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      letterSpacing: '0.12em',
                      color: 'var(--color-solar)',
                      textTransform: 'uppercase',
                    }}
                  >
                    Tier {m.tier}
                  </span>
                </div>
                <div className="k-display" style={{ fontSize: '1rem', margin: '0.25rem 0 0.5rem' }}>
                  {m.name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
                  {m.slots.map((s, i) => (
                    <span
                      key={`${m.id}-s-${i}`}
                      title={PART_LABEL[s.type]}
                      style={{
                        fontSize: '1.1rem',
                        padding: '0.15rem 0.4rem',
                        border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      {PART_ICON[s.type]}
                    </span>
                  ))}
                </div>
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--color-muted)',
                    marginBottom: 10,
                  }}
                >
                  {m.slots.length} slots
                </div>
                {isActive ? (
                  <Button variant="ghost" block disabled>
                    ● In use
                  </Button>
                ) : m.price && m.price > 0 ? (
                  <Button variant="cta" block onClick={() => purchaseShip(m)}>
                    Buy · {m.price.toLocaleString()}¢
                  </Button>
                ) : (
                  <Button variant="primary" block onClick={() => switchShip(m)}>
                    Switch to this ship
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function Toast({ msg }: { msg: string }) {
  return (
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
      {msg}
    </div>
  );
}
