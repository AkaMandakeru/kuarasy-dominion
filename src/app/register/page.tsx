'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/layout/AuthShell';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';

interface FormErrors {
  username?: string;
  email?: string;
  password?: string;
  birthdate?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    birthdate: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!form.username.trim()) next.username = 'Callsign required.';
    else if (form.username.length < 3) next.username = 'At least 3 characters.';

    if (!form.email.trim()) next.email = 'Comm channel required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Not a valid address.';

    if (!form.password) next.password = 'Password required.';
    else if (form.password.length < 6) next.password = 'Minimum 6 characters.';

    if (!form.birthdate) next.birthdate = 'Date of birth required.';
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError(null);
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        birthdate: form.birthdate,
      });
      router.push('/profile');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Enlistment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const onChange = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((err) => ({ ...err, [field]: undefined }));
  };

  return (
    <AuthShell
      title="Enlistment Protocol"
      subtitle="Register your callsign. Your frigate is fueled."
      footer={
        <p className="k-text-muted" style={{ fontSize: '0.85rem' }}>
          Already enlisted?{' '}
          <Link href="/login" className="k-text-plasma">
            Login →
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <Field
          id="username"
          label="Callsign"
          placeholder="captain.orion"
          value={form.username}
          onChange={onChange('username')}
          error={errors.username}
          autoComplete="username"
        />
        <Field
          id="email"
          label="Comm Channel (Email)"
          type="email"
          placeholder="pilot@kuarasy.void"
          value={form.email}
          onChange={onChange('email')}
          error={errors.email}
          autoComplete="email"
        />
        <Field
          id="password"
          label="Encryption Key (Password)"
          type="password"
          placeholder="••••••••"
          value={form.password}
          onChange={onChange('password')}
          error={errors.password}
          autoComplete="new-password"
        />
        <Field
          id="birthdate"
          label="Date of Birth"
          type="date"
          value={form.birthdate}
          onChange={onChange('birthdate')}
          error={errors.birthdate}
        />

        {apiError && (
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
            {apiError}
          </div>
        )}

        <Button type="submit" variant="cta" block disabled={submitting}>
          {submitting ? 'Registering…' : 'Enlist'}
        </Button>
      </form>
    </AuthShell>
  );
}

function Field({
  id,
  label,
  error,
  ...inputProps
}: {
  id: string;
  label: string;
  error?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div style={{ marginBottom: '1rem' }}>
      <label htmlFor={id} className="k-label">
        {label}
      </label>
      <input id={id} name={id} className="k-input" {...inputProps} />
      {error && (
        <div
          style={{
            marginTop: 4,
            color: 'var(--color-shield)',
            fontSize: '0.78rem',
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
