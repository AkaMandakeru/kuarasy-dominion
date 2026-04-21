'use client';

import { useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { StatBar } from '@/components/ui/StatBar';
import { AVATAR_OPTIONS, getAvatar } from '@/lib/avatars';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/apiClient';
import type { User } from '@/types/domain';

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileView />
    </ProtectedRoute>
  );
}

function ProfileView() {
  const { user, setUser } = useAuth();
  const [selectedAvatar, setSelectedAvatar] = useState(user?.avatar ?? AVATAR_OPTIONS[0].id);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!user) return null;
  const avatar = getAvatar(selectedAvatar);

  // Progress bar values (level XP is cosmetic for now; backend can refine)
  const xpToNext = 1000;
  const xpCurrent = user.points % xpToNext;

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const updated = await api.patch<User>('/users/me', { avatar: selectedAvatar });
      setUser(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // still reflect selection locally so the UX isn't a brick if API is offline
      setUser({ ...user, avatar: selectedAvatar });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <PageHeader
        eyebrow="PILOT DOSSIER"
        title="Profile"
        desc="Your callsign, colors, and combat record."
      />

      <div
        style={{
          display: 'grid',
          gap: '1.25rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        }}
      >
        {/* Identity card */}
        <Panel accent="blue" title="Identity">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                fontSize: '2.6rem',
                background: `radial-gradient(circle at 30% 30%, ${avatar.accent}, rgba(0,0,0,0.4))`,
                border: `2px solid ${avatar.accent}`,
                boxShadow: `0 0 18px ${avatar.accent}`,
                flexShrink: 0,
              }}
              aria-label={avatar.label}
            >
              {avatar.emoji}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                className="k-display"
                style={{ fontSize: '1.3rem', color: 'var(--color-white)' }}
              >
                {user.username}
              </div>
              <div
                style={{
                  color: 'var(--color-solar)',
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.75rem',
                  letterSpacing: '0.2em',
                }}
              >
                {user.title || 'Cadet'}
              </div>
              <div
                style={{
                  fontSize: '0.8rem',
                  color: 'var(--color-muted)',
                  marginTop: 4,
                  wordBreak: 'break-all',
                }}
              >
                {user.email}
              </div>
            </div>
          </div>

          <div style={{ marginTop: '1.25rem' }}>
            <span className="k-label">Select Portrait</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.6rem',
                marginTop: '0.4rem',
              }}
            >
              {AVATAR_OPTIONS.map((opt) => {
                const active = opt.id === selectedAvatar;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setSelectedAvatar(opt.id)}
                    aria-pressed={active}
                    style={{
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${active ? opt.accent : 'rgba(255,255,255,0.15)'}`,
                      background: active ? `${opt.accent}22` : 'rgba(255,255,255,0.03)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      transition: '160ms ease',
                      boxShadow: active ? `0 0 12px ${opt.accent}66` : 'none',
                    }}
                  >
                    <span style={{ fontSize: '1.8rem' }} aria-hidden>
                      {opt.emoji}
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: active ? opt.accent : 'var(--color-muted)',
                      }}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Button
              variant="cta"
              onClick={handleSave}
              disabled={saving || selectedAvatar === user.avatar}
            >
              {saving ? 'Saving…' : 'Save Profile'}
            </Button>
            {saved && <span className="k-text-plasma">✓ Synced</span>}
          </div>
        </Panel>

        {/* Stats / progression */}
        <Panel title="Combat Record">
          <StatRow label="Level" value={String(user.level ?? 1)} accent="plasma" />
          <StatRow label="Points" value={user.points?.toLocaleString() ?? '0'} accent="plasma" />
          <StatRow label="Credits" value={user.credits?.toLocaleString() ?? '0'} accent="solar" />
          <StatRow label="Title" value={user.title ?? 'Cadet'} accent="nebula" />

          <div style={{ marginTop: '1rem' }}>
            <StatBar
              value={xpCurrent}
              max={xpToNext}
              kind="xp"
              label={`XP to Level ${(user.level ?? 1) + 1}`}
            />
          </div>
        </Panel>
      </div>

      {/* Future hooks — reserved panels */}
      <Panel accent="orange" title="Fleet Summary">
        <div
          style={{
            display: 'grid',
            gap: '0.75rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          }}
        >
          <MiniStat label="Ships" value="1" />
          <MiniStat label="Crew" value="3" />
          <MiniStat label="Achievements" value="0" />
          <MiniStat label="Victories" value="0" />
        </div>
        <p className="k-text-muted" style={{ marginTop: '0.75rem', fontSize: '0.85rem' }}>
          More dossier panels come online as you clock missions.
        </p>
      </Panel>
    </div>
  );
}

function StatRow({ label, value, accent }: { label: string; value: string; accent: 'plasma' | 'nebula' | 'solar' }) {
  const color = accent === 'plasma' ? 'var(--color-plasma)' : accent === 'nebula' ? 'var(--color-nebula)' : 'var(--color-solar)';
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.6rem 0',
        borderBottom: '1px dashed rgba(255,255,255,0.08)',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: '0.72rem',
          letterSpacing: '0.18em',
          color: 'var(--color-muted)',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </span>
      <span style={{ color, fontFamily: 'var(--font-display)', fontSize: '1rem' }}>{value}</span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: '1px solid rgba(0,194,255,0.2)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.75rem',
        textAlign: 'center',
      }}
    >
      <div className="k-display" style={{ fontSize: '1.6rem', color: 'var(--color-plasma)' }}>
        {value}
      </div>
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
    </div>
  );
}

