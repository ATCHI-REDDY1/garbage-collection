import React, { useState } from 'react';
import { LogIn, UserPlus, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage({ navigate, redirectAfter }) {
  const { login, register, registerAdmin, logout } = useAuth();
  const [mode, setMode] = useState('login');
  const [accountType, setAccountType] = useState('citizen');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const finishSignIn = (user, expectedRole) => {
    if (user.role !== expectedRole) {
      logout();
      const actualRole = user.role === 'staff' ? 'Staff' : user.role === 'admin' ? 'Admin' : 'Citizen';
      setError(`This account is registered as ${actualRole}. Choose ${actualRole} in “Sign in as” and try again.`);
      return;
    }
    if (redirectAfter) navigate(redirectAfter);
    else if (user.role === 'staff' || user.role === 'admin') navigate('dashboard');
    else navigate('my-complaints');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        finishSignIn(user, accountType);
      } else if (mode === 'register-admin') {
        const user = await registerAdmin({ name, email, phone, password, setup_key: setupKey });
        finishSignIn(user, 'admin');
      } else {
        const user = await register({ name, email, phone, password });
        finishSignIn(user, 'citizen');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-narrow" style={{ maxWidth: 560 }}>
      <div className="card">
        <div style={{ display: 'flex', gap: 6, marginBottom: 20, background: 'var(--surface-muted)', padding: 4, borderRadius: 10 }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1, background: mode === 'login' ? undefined : 'transparent', color: mode === 'login' ? undefined : 'var(--ink-secondary)', boxShadow: mode === 'login' ? undefined : 'none' }}
            onClick={() => { setMode('login'); setError(''); }}
          >
            <LogIn size={15} />
            Sign In
          </button>
          <button
            type="button"
            className={`btn ${mode !== 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1, background: mode !== 'login' ? undefined : 'transparent', color: mode !== 'login' ? undefined : 'var(--ink-secondary)', boxShadow: mode !== 'login' ? undefined : 'none' }}
            onClick={() => {
              if (accountType !== 'staff') {
                setMode(accountType === 'admin' ? 'register-admin' : 'register');
                setError('');
              }
            }}
            disabled={accountType === 'staff'}
          >
            <UserPlus size={15} />
            {accountType === 'admin' ? 'Set Up First Admin' : 'Register Citizen'}
          </button>
        </div>

        <h2 className="card-title" style={{ fontSize: '1.25rem', marginBottom: 4 }}>
          {mode === 'login'
            ? 'Welcome back'
            : mode === 'register-admin'
              ? 'Set up first administrator'
              : 'Create citizen account'}
        </h2>
        <p className="card-subtitle" style={{ marginBottom: 18 }}>
          {mode === 'login'
            ? 'Choose your account type, then sign in with your email and password.'
            : mode === 'register-admin'
              ? 'Create the first administrator account with the private setup key configured for this app.'
              : 'Register to submit civic grievances, receive status updates, and confirm resolutions.'}
        </p>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'login' && (
            <div className="field">
              <label htmlFor="account-type">Sign in as</label>
              <select
                id="account-type"
                className="select"
                value={accountType}
                onChange={(e) => { setAccountType(e.target.value); setError(''); }}
              >
                <option value="citizen">Citizen</option>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}

          {mode !== 'login' && (
            <>
              <div className="field">
                <label>Full Name</label>
                <input
                  className="input"
                  placeholder="e.g. Ananya Deshmukh"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Phone Number (optional)</label>
                <input
                  className="input"
                  placeholder="+91 98765 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          {mode === 'login' && accountType === 'staff' && (
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Department staff accounts are created by an administrator in the Department Hub.
            </p>
          )}

          {mode === 'register-admin' && (
            <div className="field">
              <label htmlFor="admin-setup-key">Administrator setup key</label>
              <input
                id="admin-setup-key"
                type="password"
                className="input"
                autoComplete="off"
                value={setupKey}
                onChange={(e) => setSetupKey(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label>Email Address</label>
            <input
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              className="input"
              placeholder={mode !== 'login' ? 'Minimum 6 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={busy}>
            {busy
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register-admin'
                  ? 'Create Admin Account'
                  : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
