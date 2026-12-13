import { FormEvent, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [show, setShow] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.isSuperAdmin ? '/admin/tenants' : '/dashboard');
    } catch {
      setError('Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-white">
      <div className="hidden lg:flex flex-col justify-between bg-night text-white p-12">
        <Brand />
        <div>
          {/* A hotel front at night: lit windows are occupied rooms. */}
          <div aria-hidden="true" className="w-80 mb-10">
            <div className="h-3 mx-6 rounded-t-lg bg-white/20" />
            <div className="grid grid-cols-6 gap-3 bg-white/5 p-5">
              {Array.from({ length: 30 }, (_, i) => (
                <span key={i} className={`h-9 rounded-t-full ${[1, 4, 8, 9, 15, 17, 20, 22, 27].includes(i) ? 'bg-gold' : 'bg-white/10'}`} />
              ))}
            </div>
            <div className="h-2 bg-gold/60" />
          </div>
          <h2 className="text-4xl font-bold leading-tight max-w-md">Every room, guest and bill in one place.</h2>
          <p className="mt-3 text-white/70 max-w-md">Reservations, check-in, housekeeping and billing for hotels, guesthouses and lodges.</p>
        </div>
        <p className="text-sm text-white/50">Keystead PMS</p>
      </div>

      <main className="flex items-center justify-center p-6">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <div className="lg:hidden mb-8 text-night"><Brand /></div>
          <h1 className="text-3xl font-bold">Welcome back</h1>
          <p className="text-slate-500 mt-1 mb-8">Sign in to your property.</p>
          {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 text-red-700 text-sm px-4 py-3">{error}</div>}

          <label htmlFor="email" className="block text-sm font-semibold mb-1.5">Email</label>
          <input id="email" type="email" autoComplete="username" required placeholder="you@yourhotel.com"
            value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand mb-5" />

          <label htmlFor="password" className="block text-sm font-semibold mb-1.5">Password</label>
          <div className="relative mb-6">
            <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand pr-16" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-sm font-medium text-brand">
              {show ? 'Hide' : 'Show'}
            </button>
          </div>

          <button type="submit" disabled={submitting} className="w-full rounded-lg bg-brand hover:bg-brand-dark text-white font-semibold py-3 disabled:opacity-60">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="text-sm text-slate-500 text-center mt-6">
            New hotel? <Link to="/signup" className="text-brand font-semibold hover:underline">Start a free trial</Link>
          </p>
        </form>
      </main>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid place-items-center w-10 h-10 rounded-lg bg-gold text-night font-bold text-lg">K</span>
      <span className="text-xl font-bold">Keystead PMS</span>
    </div>
  );
}
