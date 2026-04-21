'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/layout/AuthShell';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier || !password) {
      setError('All fields required.');
      return;
    }
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      router.push('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Access Terminal"
      subtitle="Authenticate to re-enter the dominion."
      footer={
        <p className="k-text-muted" style={{ fontSize: '0.85rem' }}>
          New recruit?{' '}
          <Link href="/register" className="k-text-plasma">
            Enlist here →
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="identifier" className="k-label">
            Username or Email
          </label>
          <input
            id="identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            className="k-input"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="captain.orion"
            required
          />
        </div>

        <div style={{ marginBottom: '1.25rem' }}>
          <label htmlFor="password" className="k-label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="k-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        {error && (
          <div
            role="alert"
            style={{
              marginBottom: '1rem',
              padding: '0.6rem 0.8rem',
              border: '1px solid rgba(255, 77, 109, 0.5)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--color-shield)',
              fontSize: '0.85rem',
              background: 'rgba(255, 77, 109, 0.08)',
            }}
          >
            {error}
          </div>
        )}

        <Button type="submit" variant="cta" block disabled={submitting}>
          {submitting ? 'Authenticating…' : 'Engage'}
        </Button>
      </form>
    </AuthShell>
  );
}
