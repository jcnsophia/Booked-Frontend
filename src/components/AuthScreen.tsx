import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export default function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string }>({
    ok: false,
    message: '',
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setStatus({ ok: false, message: '' });

    try {
      if (mode === 'login') {
        const res = await api.post('/auth/login', { email, password });
        const token =
          res.data?.access_token ?? res.data?.accessToken ?? res.data?.token;
        if (token) {
          localStorage.setItem('accessToken', token);
        }
        if (res.data?.user) {
          localStorage.setItem('user', JSON.stringify(res.data.user));
        }
        navigate('/library');
      } else {
        const res = await api.post('/auth/register', {
          name: username,
          email,
          password,
        });
        const token =
          res.data?.access_token ?? res.data?.accessToken ?? res.data?.token;
        if (token) {
          localStorage.setItem('accessToken', token);
        }
        if (res.data?.user) {
          localStorage.setItem('user', JSON.stringify(res.data.user));
        }
        setStatus({ ok: true, message: '' });
      }
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      const message = Array.isArray(apiMsg)
        ? apiMsg.join(', ')
        : apiMsg || 'Unable to authenticate. Check your details and try again.';
      setStatus({ ok: false, message });
    } finally {
      setPending(false);
    }
  }

  const form = (
    <div className="auth-form-wrap">
      <h1>
        <Link to="/">booked.</Link>
      </h1>
      <p className="auth-copy">
        <strong>Your collection is waiting.</strong>
        <br />
        Sign in to pick up where you left off.
      </p>
      <form onSubmit={handleSubmit} className="auth-form">
        {mode === 'register' && (
          <label>
            Username
            <input
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="fimperial"
              autoComplete="username"
              required
            />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="type your email here"
            autoComplete="email"
            required
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="type your password here"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={8}
            required
          />
        </label>
        <button type="submit" disabled={pending}>
          {pending ? 'please wait...' : mode === 'login' ? 'Log In' : 'Sign Up'}
        </button>
        {status.message && (
          <p
            className={`form-message ${status.ok ? 'success' : 'error'}`}
            role="status"
          >
            {status.message}
          </p>
        )}
      </form>
      {mode === 'login' && (
        <p className="new-account">
          new to BOOKED? <Link to="/register">Create an account.</Link>
        </p>
      )}
      {mode === 'register' && status.ok && (
        <div className="created-card" role="status">
          <img
            src="/booked/bced0c52dde11ebe.svg"
            alt=""
            width={40}
            height={40}
          />
          <strong>Account Successfully Created</strong>
          <button type="button" onClick={() => navigate('/library')}>
            continue
          </button>
        </div>
      )}
    </div>
  );

  return (
    <main className={`auth-page ${mode}`}>
      <section className="auth-brand" aria-label="Booked">
        {mode === 'login' ? form : null}
      </section>
      <section className="auth-panel">
        {mode === 'register' ? form : null}
      </section>
      <div className="auth-vertical" aria-hidden="true">
        booked.
      </div>
    </main>
  );
}