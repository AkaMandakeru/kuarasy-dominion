'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';

const FEATURES = [
  {
    icon: '🛸',
    title: 'Modular Ships',
    desc: 'Slot guns, shields, cargo, and cores. Your hull, your rules — every bolt changes the fight.',
  },
  {
    icon: '👥',
    title: 'Living Crew',
    desc: 'Recruit, combine, and rank up crew cards. Rarity, role, and synergy decide who mans the bridge.',
  },
  {
    icon: '⚔️',
    title: 'Turn-Based Combat',
    desc: 'Initiative matters. Shield, then HP, then silence. Skill bars, crit windows, no luck-walls.',
  },
  {
    icon: '🌌',
    title: 'Open Dominion',
    desc: 'Plot routes across the Kuarasy sector. Dungeons, planets, factions — and whatever finds you first.',
  },
  {
    icon: '🏆',
    title: 'Achievements',
    desc: 'Every planet touched, every captain shattered — it all logs. Hunt completion the long way.',
  },
  {
    icon: '🛠️',
    title: 'Ship Yard',
    desc: 'Trade up hulls when the mission outgrows the metal. Bigger ships, bigger crews, bigger risk.',
  },
];

const STATS = [
  { n: '12', l: 'Ship Models' },
  { n: '48', l: 'Crew Roles' },
  { n: '∞', l: 'Star Systems' },
];

export default function LandingPage() {
  const [inviteCopied, setInviteCopied] = useState(false);

  const handleInvite = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : 'https://kuarasy.game';
    const text = `You've been drafted into the Kuarasy Dominion. Grab your ship: ${url}`;
    try {
      if (navigator?.share) {
        await navigator.share({ title: 'Kuarasy Dominion', text, url });
      } else {
        await navigator.clipboard.writeText(text);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2400);
      }
    } catch {
      /* user cancelled — no-op */
    }
  };

  return (
    <div className="k-grid-bg">
      {/* Top bar */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '1rem 1.25rem',
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'rgba(5,7,10,0.75)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid rgba(0, 194, 255, 0.2)',
        }}
      >
        <div className="k-navbar__brand" style={{ fontSize: '0.95rem' }}>
          KUARASY<span>::</span>DOMINION
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link href="/login">
            <Button variant="ghost" style={{ padding: '0.5rem 0.9rem', fontSize: '0.75rem' }}>
              Login
            </Button>
          </Link>
          <Link href="/register">
            <Button variant="cta" style={{ padding: '0.5rem 0.9rem', fontSize: '0.75rem' }}>
              Enlist
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="k-section" style={{ paddingTop: '3rem' }}>
        <div
          className="k-container"
          style={{
            display: 'grid',
            gap: '2.5rem',
            gridTemplateColumns: '1fr',
            alignItems: 'center',
          }}
        >
          <div>
            <span
              className="k-display"
              style={{
                color: 'var(--color-solar)',
                fontSize: '0.75rem',
                letterSpacing: '0.3em',
              }}
            >
              ⟢ OPEN BETA ENLISTMENT ⟣
            </span>
            <h1
              className="k-display"
              style={{
                fontSize: 'clamp(2.2rem, 6vw, 4.2rem)',
                lineHeight: 1.05,
                margin: '0.75rem 0 1rem',
                textShadow: '0 0 22px rgba(0,255,159,0.25)',
              }}
            >
              Claim the <span className="k-text-plasma">void</span>.<br />
              Command the <span className="k-text-nebula">dominion</span>.
            </h1>
            <p
              className="k-text-muted"
              style={{ fontSize: '1.05rem', maxWidth: 560, lineHeight: 1.6 }}
            >
              A turn-based space-ship RPG where every crew card, every bolt on the hull, and every
              initiative roll decides who makes it home. Build a fleet. Bury the rest.
            </p>
            <div
              style={{
                marginTop: '1.75rem',
                display: 'flex',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <Link href="/register">
                <Button variant="cta" icon="⚡">
                  Create Account
                </Button>
              </Link>
              <Button variant="primary" icon="📡" onClick={handleInvite}>
                {inviteCopied ? 'Link copied ✓' : 'Invite a pilot'}
              </Button>
              <Link href="#features">
                <Button variant="ghost">Tour the systems</Button>
              </Link>
            </div>

            <div
              style={{
                marginTop: '2.5rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '1rem',
                maxWidth: 480,
              }}
            >
              {STATS.map((s) => (
                <div key={s.l}>
                  <div
                    className="k-display"
                    style={{ fontSize: '1.8rem', color: 'var(--color-plasma)' }}
                  >
                    {s.n}
                  </div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      letterSpacing: '0.2em',
                      color: 'var(--color-muted)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {s.l}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hero art panel */}
          <div style={{ display: 'grid', placeItems: 'center' }}>
            <Panel accent="blue" scanline style={{ width: '100%', maxWidth: 520 }}>
              <div
                style={{
                  aspectRatio: '1 / 1',
                  display: 'grid',
                  placeItems: 'center',
                  background:
                    'radial-gradient(circle at 30% 30%, rgba(0,194,255,0.25), transparent 55%), radial-gradient(circle at 70% 70%, rgba(0,255,159,0.22), transparent 60%)',
                  borderRadius: 'var(--radius-md)',
                  position: 'relative',
                }}
              >
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: '10%',
                    border: '1px dashed rgba(0,255,159,0.35)',
                    borderRadius: '50%',
                    animation: 'k-pulse 3.5s ease-in-out infinite',
                  }}
                />
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: '20%',
                    border: '1px dashed rgba(0,194,255,0.35)',
                    borderRadius: '50%',
                  }}
                />
                <div style={{ fontSize: 'clamp(3rem, 18vw, 7rem)' }} aria-hidden>
                  🛰️
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '0.75rem',
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.7rem',
                  letterSpacing: '0.2em',
                  color: 'var(--color-muted)',
                }}
              >
                <span>SECTOR 04 · KUARASY</span>
                <span className="k-text-plasma">● LIVE</span>
              </div>
            </Panel>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="k-section">
        <div className="k-container">
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span
              className="k-display"
              style={{ color: 'var(--color-nebula)', fontSize: '0.7rem', letterSpacing: '0.3em' }}
            >
              SYSTEMS ONLINE
            </span>
            <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', margin: '0.5rem 0' }}>
              Built for captains who hate losing.
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gap: '1rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            }}
          >
            {FEATURES.map((f) => (
              <Panel key={f.title} style={{ minHeight: 180 }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }} aria-hidden>
                  {f.icon}
                </div>
                <h3 className="k-display" style={{ fontSize: '0.95rem', margin: '0 0 0.4rem' }}>
                  {f.title}
                </h3>
                <p className="k-text-muted" style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
                  {f.desc}
                </p>
              </Panel>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary CTA */}
      <section className="k-section" style={{ paddingTop: '1rem' }}>
        <div className="k-container">
          <Panel accent="orange" style={{ textAlign: 'center', padding: '2rem' }}>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 2rem)', margin: '0 0 0.5rem' }}>
              The dominion isn&apos;t waiting.
            </h2>
            <p className="k-text-muted" style={{ maxWidth: 520, margin: '0 auto 1.25rem' }}>
              Pull a ship, draft a crew, plot your first jump. Your starting frigate is one click
              away.
            </p>
            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <Link href="/register">
                <Button variant="cta" icon="🚀">
                  Launch my ship
                </Button>
              </Link>
              <Button variant="ghost" icon="📡" onClick={handleInvite}>
                {inviteCopied ? 'Copied ✓' : 'Invite crew'}
              </Button>
            </div>
          </Panel>
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          padding: '2rem 1rem',
          textAlign: 'center',
          color: 'var(--color-muted)',
          fontSize: '0.8rem',
          borderTop: '1px solid rgba(0, 194, 255, 0.15)',
        }}
      >
        © {new Date().getFullYear()} Kuarasy Dominion · Built for captains, not tourists.
      </footer>
    </div>
  );
}
