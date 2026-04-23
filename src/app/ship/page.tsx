'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/lib/apiClient';
import { playerApi } from '@/lib/api/player';
import { storeApi } from '@/lib/api/store';
import { equipmentApi } from '@/lib/api/equipment';
import type {
  InventoryItem,
  Item,
  PlayerShip,
  PlayerShipStats,
  ShipModel,
  SlotType,
} from '@/types/domain';

type ShopTab = 'ships' | 'store-items' | 'store-ships';

const SLOT_ICON: Record<SlotType, string> = {
  gun: '🔫',
  engine: '🚀',
  shield: '🛡️',
  cockpit: '🧑‍🚀',
};

const SLOT_LABEL: Record<SlotType, string> = {
  gun: 'Gun',
  engine: 'Engine',
  shield: 'Shield',
  cockpit: 'Cockpit',
};

export default function ShipPage() {
  return (
    <ProtectedRoute>
      <ShipView />
    </ProtectedRoute>
  );
}

function ShipView() {
  const { user, refreshUser } = useAuth();
  const [ship, setShip] = useState<PlayerShip | null>(null);
  const [stats, setStats] = useState<PlayerShipStats | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [ownedShips, setOwnedShips] = useState<PlayerShip[]>([]);
  const [shopItems, setShopItems] = useState<Item[]>([]);
  const [shopShips, setShopShips] = useState<ShipModel[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'bad' } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<ShopTab>('ships');

  const flash = useCallback((msg: string, tone: 'info' | 'bad' = 'info') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 2400);
  }, []);

  const loadAll = useCallback(async () => {
    const [shipRes, statsRes, invRes, shipsRes] = await Promise.allSettled([
      playerApi.activeShip(),
      playerApi.activeShipStats(),
      playerApi.inventory(),
      playerApi.ships(),
    ]);
    if (shipRes.status === 'fulfilled') setShip(shipRes.value);
    if (statsRes.status === 'fulfilled') setStats(statsRes.value);
    if (invRes.status === 'fulfilled') setInventory(invRes.value);
    if (shipsRes.status === 'fulfilled') setOwnedShips(shipsRes.value);
  }, []);

  const refreshShipAndStats = useCallback(async () => {
    const [s, st] = await Promise.allSettled([
      playerApi.activeShip(),
      playerApi.activeShipStats(),
    ]);
    if (s.status === 'fulfilled') setShip(s.value);
    if (st.status === 'fulfilled') setStats(st.value);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await loadAll();
      } finally {
        setLoading(false);
      }
    })();
  }, [loadAll]);

  // Lazy-load store data on first switch to a store tab.
  useEffect(() => {
    if (tab === 'store-items' && shopItems.length === 0) {
      storeApi.items().then(setShopItems).catch(() => {});
    }
    if (tab === 'store-ships' && shopShips.length === 0) {
      storeApi.ships().then(setShopShips).catch(() => {});
    }
  }, [tab, shopItems.length, shopShips.length]);

  const activeSlot = useMemo(
    () => ship?.ship_model.slots.find((s) => s.id === activeSlotId) ?? null,
    [ship, activeSlotId],
  );

  const equippedByDefId = useMemo(() => {
    const map = new Map<string, Item>();
    ship?.equipped_items.forEach((e) => map.set(e.slot_definition.id, e.item));
    return map;
  }, [ship]);

  const equippedItemIds = useMemo(() => {
    const s = new Set<string>();
    ship?.equipped_items.forEach((e) => s.add(e.item.id));
    return s;
  }, [ship]);

  const itemsForActiveSlot = useMemo(() => {
    if (!activeSlot) return [];
    return inventory
      .filter((inv) => inv.item.slot_type === activeSlot.slot_type)
      // hide items already equipped on this ship in another slot
      .filter((inv) => {
        const equipped = ship?.equipped_items.find((e) => e.item.id === inv.item.id);
        return !equipped || equipped.slot_definition.id === activeSlot.id;
      });
  }, [activeSlot, inventory, ship]);

  const handleEquip = async (slotDefId: string, itemId: string) => {
    setBusy(slotDefId);
    try {
      await equipmentApi.equip(slotDefId, itemId);
      await refreshShipAndStats();
      flash('Module locked in.');
    } catch (err) {
      flash(errMsg(err, 'Equip failed.'), 'bad');
    } finally {
      setBusy(null);
    }
  };

  const handleUnequip = async (slotDefId: string) => {
    setBusy(slotDefId);
    try {
      await equipmentApi.unequip(slotDefId);
      await refreshShipAndStats();
      flash('Slot cleared.');
    } catch (err) {
      flash(errMsg(err, 'Unequip failed.'), 'bad');
    } finally {
      setBusy(null);
    }
  };

  const handleActivateShip = async (shipId: string) => {
    setBusy(shipId);
    try {
      await playerApi.activateShip(shipId);
      await loadAll();
      flash('Active ship switched.');
    } catch (err) {
      flash(errMsg(err, 'Switch failed.'), 'bad');
    } finally {
      setBusy(null);
    }
  };

  const handleBuyItem = async (itemId: string) => {
    setBusy(itemId);
    try {
      await storeApi.buyItem(itemId);
      const [inv] = await Promise.all([playerApi.inventory(), refreshUser()]);
      setInventory(inv);
      flash('Purchase complete.');
    } catch (err) {
      flash(errMsg(err, 'Purchase failed.'), 'bad');
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }} className="k-pulse k-text-muted">
        Loading hangar…
      </div>
    );
  }

  if (!ship || !stats) {
    return (
      <Panel>
        <p className="k-text-muted">
          No active ship found. The backend didn&apos;t return one — check that your account has a
          starting ship, or activate one from the list below.
        </p>
      </Panel>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="SHIP MANAGEMENT"
        title={`${ship.nickname} · ${ship.ship_model.name}`}
        desc={`Tier ${ship.ship_model.tier} · ${ship.ship_model.slots.length} hardpoints`}
        actions={
          user && (
            <div
              style={{
                textAlign: 'right',
                fontFamily: 'var(--font-display)',
                letterSpacing: '0.14em',
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>CREDITS</div>
              <div style={{ fontSize: '1.4rem', color: 'var(--color-solar)' }}>
                {user.money.toLocaleString()}¢
              </div>
            </div>
          )
        }
      />

      {toast && <Toast msg={toast.msg} tone={toast.tone} />}

      <div
        style={{
          display: 'grid',
          gap: '1.25rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        }}
      >
        <Panel accent="blue" title="Hull Stats">
          <div
            style={{
              display: 'grid',
              gap: '0.5rem',
              gridTemplateColumns: 'repeat(2, 1fr)',
            }}
          >
            <BigStat label="Attack" value={stats.attack} color="var(--color-shield)" />
            <BigStat label="Defense" value={stats.defense} color="var(--color-nebula)" />
            <BigStat label="Speed" value={stats.speed} color="var(--color-plasma)" />
            <BigStat label="HP" value={stats.hp} color="var(--color-solar)" />
          </div>
          <p className="k-text-muted" style={{ fontSize: '0.78rem', marginTop: '0.75rem' }}>
            Base {ship.ship_model.base_attack}/{ship.ship_model.base_defense}/
            {ship.ship_model.base_speed}/{ship.ship_model.base_hp} + equipped bonuses.
          </p>
        </Panel>

        <Panel
          title="Hardpoints"
          actions={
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
          }
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.6rem',
            }}
          >
            {ship.ship_model.slots
              .slice()
              .sort((a, b) => a.slot_index - b.slot_index)
              .map((slot) => {
                const item = equippedByDefId.get(slot.id);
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
                      {SLOT_ICON[slot.slot_type]}
                    </div>
                    <div
                      className="k-display"
                      style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}
                    >
                      {SLOT_LABEL[slot.slot_type]} · {slot.slot_index + 1}
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: '0.75rem',
                        color: item ? 'var(--color-plasma)' : 'var(--color-muted)',
                        minHeight: 18,
                      }}
                      title={item?.name}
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
        title={activeSlot ? `Compatible ${SLOT_LABEL[activeSlot.slot_type]} modules` : 'Inventory'}
      >
        {!activeSlot ? (
          <p className="k-text-muted">Select a hardpoint above to swap its module.</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gap: '0.6rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            }}
          >
            {equippedByDefId.has(activeSlot.id) && (
              <button
                type="button"
                onClick={() => handleUnequip(activeSlot.id)}
                disabled={busy === activeSlot.id}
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
            {itemsForActiveSlot.length === 0 ? (
              <p className="k-text-muted" style={{ gridColumn: '1/-1' }}>
                No compatible modules in your inventory.
              </p>
            ) : (
              itemsForActiveSlot.map((inv) => {
                const equippedHere = equippedByDefId.get(activeSlot.id)?.id === inv.item.id;
                return (
                  <ItemCard
                    key={inv.id}
                    item={inv.item}
                    selected={equippedHere}
                    disabled={busy === activeSlot.id}
                    cta={equippedHere ? '● Equipped' : 'Tap to equip'}
                    onClick={() => !equippedHere && handleEquip(activeSlot.id, inv.item.id)}
                  />
                );
              })
            )}
          </div>
        )}
      </Panel>

      {/* Shipyard tabs */}
      <Panel title="Shipyard">
        <div
          role="tablist"
          style={{
            display: 'flex',
            gap: '0.25rem',
            flexWrap: 'wrap',
            marginBottom: '1rem',
            borderBottom: '1px solid rgba(0,194,255,0.18)',
          }}
        >
          <TabButton active={tab === 'ships'} onClick={() => setTab('ships')}>
            My Ships
          </TabButton>
          <TabButton active={tab === 'store-items'} onClick={() => setTab('store-items')}>
            Module Store
          </TabButton>
          <TabButton active={tab === 'store-ships'} onClick={() => setTab('store-ships')}>
            Ship Catalog
          </TabButton>
        </div>

        {tab === 'ships' && (
          <div
            style={{
              display: 'grid',
              gap: '0.75rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            }}
          >
            {ownedShips.map((s) => {
              const isActive = s.is_active;
              return (
                <div
                  key={s.id}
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
                      {s.ship_model.name}
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        letterSpacing: '0.12em',
                        color: 'var(--color-solar)',
                        textTransform: 'uppercase',
                      }}
                    >
                      Tier {s.ship_model.tier}
                    </span>
                  </div>
                  <div className="k-display" style={{ fontSize: '1rem', marginBottom: 6 }}>
                    {s.nickname}
                  </div>
                  <SlotStrip slots={s.ship_model.slots.map((sl) => sl.slot_type)} />
                  <div style={{ marginTop: 10 }}>
                    {isActive ? (
                      <Button variant="ghost" block disabled>
                        ● Active
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        block
                        disabled={busy === s.id}
                        onClick={() => handleActivateShip(s.id)}
                      >
                        {busy === s.id ? 'Switching…' : 'Switch to this ship'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'store-items' && (
          <div
            style={{
              display: 'grid',
              gap: '0.6rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            }}
          >
            {shopItems.length === 0 ? (
              <p className="k-text-muted">Loading catalog…</p>
            ) : (
              shopItems.map((it) => (
                <ItemCard
                  key={it.id}
                  item={it}
                  cta={`Buy · ${it.price.toLocaleString()}¢`}
                  disabled={busy === it.id || (user ? user.money < it.price : false)}
                  onClick={() => handleBuyItem(it.id)}
                  variant="buy"
                />
              ))
            )}
          </div>
        )}

        {tab === 'store-ships' && (
          <div
            style={{
              display: 'grid',
              gap: '0.75rem',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            }}
          >
            {shopShips.length === 0 ? (
              <p className="k-text-muted">Loading catalog…</p>
            ) : (
              shopShips.map((m) => (
                <div key={m.id} className="k-panel" style={{ padding: '1rem' }}>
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
                      {m.name}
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
                  <p
                    className="k-text-muted"
                    style={{ fontSize: '0.82rem', margin: '0 0 0.5rem' }}
                  >
                    {m.description}
                  </p>
                  <SlotStrip slots={m.slots.map((sl) => sl.slot_type)} />
                  <div
                    style={{
                      marginTop: 10,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontFamily: 'var(--font-display)',
                        color: 'var(--color-solar)',
                      }}
                    >
                      {m.price.toLocaleString()}¢
                    </span>
                    <Button
                      variant="ghost"
                      disabled
                      title="Ship purchasing endpoint not yet exposed by the backend."
                    >
                      Coming soon
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function BigStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div
      style={{
        border: '1px solid rgba(0,194,255,0.25)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.6rem 0.75rem',
      }}
    >
      <div
        style={{
          fontSize: '0.65rem',
          letterSpacing: '0.18em',
          color: 'var(--color-muted)',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </div>
      <div className="k-display" style={{ fontSize: '1.4rem', color }}>
        {value}
      </div>
    </div>
  );
}

function SlotStrip({ slots }: { slots: SlotType[] }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {slots.map((t, i) => (
        <span
          key={`${t}-${i}`}
          title={SLOT_LABEL[t]}
          style={{
            fontSize: '1.1rem',
            padding: '0.15rem 0.4rem',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          {SLOT_ICON[t]}
        </span>
      ))}
    </div>
  );
}

function ItemCard({
  item,
  selected,
  disabled,
  cta,
  onClick,
  variant,
}: {
  item: Item;
  selected?: boolean;
  disabled?: boolean;
  cta: string;
  onClick?: () => void;
  variant?: 'equip' | 'buy';
}) {
  const buyTint = variant === 'buy';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        textAlign: 'left',
        padding: '0.85rem',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${selected ? 'var(--color-plasma)' : buyTint ? 'rgba(255,159,28,0.35)' : 'rgba(0,194,255,0.25)'}`,
        background: selected
          ? 'rgba(0,255,159,0.08)'
          : buyTint
            ? 'rgba(255,159,28,0.04)'
            : 'rgba(5,7,10,0.5)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        color: 'var(--color-white)',
        opacity: disabled ? 0.55 : 1,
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
          {SLOT_ICON[item.slot_type]}
        </span>
        <span
          style={{
            fontSize: '0.7rem',
            letterSpacing: '0.14em',
            color: 'var(--color-solar)',
            fontFamily: 'var(--font-display)',
            textTransform: 'uppercase',
          }}
        >
          Tier {item.tier}
        </span>
      </div>
      <div className="k-display" style={{ fontSize: '0.9rem' }}>
        {item.name}
      </div>
      {item.description && (
        <p
          className="k-text-muted"
          style={{ fontSize: '0.75rem', margin: '0.25rem 0 0.5rem' }}
        >
          {item.description}
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
        {bonusChip('ATK', item.attack_bonus)}
        {bonusChip('DEF', item.defense_bonus)}
        {bonusChip('SPD', item.speed_bonus)}
        {bonusChip('HP', item.hp_bonus)}
      </div>
      {item.skills.length > 0 && (
        <div
          style={{
            marginTop: 8,
            fontSize: '0.72rem',
            color: 'var(--color-nebula)',
            letterSpacing: '0.08em',
          }}
        >
          {item.skills.length} skill{item.skills.length > 1 ? 's' : ''} attached
        </div>
      )}
      <div
        style={{
          marginTop: 10,
          fontSize: '0.72rem',
          letterSpacing: '0.14em',
          color: selected
            ? 'var(--color-plasma)'
            : buyTint
              ? 'var(--color-solar)'
              : 'var(--color-muted)',
          textTransform: 'uppercase',
          fontFamily: 'var(--font-display)',
        }}
      >
        {cta}
      </div>
    </button>
  );
}

function bonusChip(label: string, value: number) {
  if (!value) return null;
  return (
    <span
      style={{
        fontSize: '0.7rem',
        padding: '0.12rem 0.45rem',
        borderRadius: 999,
        background: 'rgba(0,255,159,0.12)',
        color: 'var(--color-plasma)',
        border: '1px solid rgba(0,255,159,0.25)',
      }}
    >
      {label} +{value}
    </span>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      style={{
        padding: '0.5rem 0.9rem',
        fontFamily: 'var(--font-display)',
        fontSize: '0.75rem',
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        background: 'transparent',
        color: active ? 'var(--color-plasma)' : 'var(--color-muted)',
        border: 'none',
        borderBottom: `2px solid ${active ? 'var(--color-plasma)' : 'transparent'}`,
        cursor: 'pointer',
        marginBottom: -1,
      }}
    >
      {children}
    </button>
  );
}

function Toast({ msg, tone }: { msg: string; tone: 'info' | 'bad' }) {
  const color = tone === 'bad' ? 'var(--color-shield)' : 'var(--color-plasma)';
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,0.88)',
        border: `1px solid ${color}`,
        color,
        padding: '0.6rem 1rem',
        borderRadius: 999,
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.1em',
        zIndex: 40,
        boxShadow: tone === 'bad'
          ? '0 0 12px rgba(255,77,109,0.5)'
          : 'var(--glow-plasma)',
      }}
    >
      {msg}
    </div>
  );
}

function errMsg(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message || fallback;
  return err instanceof Error ? err.message : fallback;
}
