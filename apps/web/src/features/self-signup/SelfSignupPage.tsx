import { FormEvent, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { Field, TextInput, Button, SelectInput } from '../../components/Form';
import { ErrorBanner } from '../../components/DataTable';
import { apiErrorMessage } from '../../utils/errors';

export function SelfSignupPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    hotelName: '', propertyCode: '', ownerFirstName: '', ownerLastName: '',
    ownerEmail: '', ownerPassword: '', plan: 'STARTER',
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post('/auth/register-hotel', form);
      await setSession(res.data.accessToken, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-10">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-xl font-semibold text-slate-900 mb-1">Start your free trial</h1>
        <p className="text-sm text-slate-500 mb-6">14 days, no card required. Set up your hotel in a couple of minutes.</p>

        {error && <ErrorBanner message={error} />}

        <Field label="Hotel / property name">
          <TextInput value={form.hotelName} onChange={(e) => setForm({ ...form, hotelName: e.target.value })} required />
        </Field>
        <Field label="Property code (short, unique to you)">
          <TextInput value={form.propertyCode} onChange={(e) => setForm({ ...form, propertyCode: e.target.value })} placeholder="e.g. SAV01" required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Your first name">
            <TextInput value={form.ownerFirstName} onChange={(e) => setForm({ ...form, ownerFirstName: e.target.value })} required />
          </Field>
          <Field label="Your last name">
            <TextInput value={form.ownerLastName} onChange={(e) => setForm({ ...form, ownerLastName: e.target.value })} required />
          </Field>
        </div>
        <Field label="Email">
          <TextInput type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} required />
        </Field>
        <Field label="Password">
          <TextInput type="password" minLength={8} value={form.ownerPassword} onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })} required />
        </Field>
        <Field label="Plan">
          <SelectInput value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
            <option value="STARTER">Starter</option>
            <option value="PROFESSIONAL">Professional</option>
            <option value="ENTERPRISE">Enterprise</option>
          </SelectInput>
        </Field>

        <Button type="submit" disabled={submitting} className="w-full mt-2">
          {submitting ? 'Creating your account…' : 'Create Account'}
        </Button>

        <p className="text-xs text-slate-500 text-center mt-4">
          Already have an account? <Link to="/login" className="text-brand hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
