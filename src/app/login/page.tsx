'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { getAccount } from '../../appwrite/client';
import { ID } from 'appwrite';

import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();
const account = getAccount();

type Mode = 'login' | 'register';

type AppState = {
  loading: boolean;
  message: string;
  user?: { id: string; name: string; email: string; role: string };
};

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Student');
  const [state, setState] = useState<AppState>({ loading: false, message: '' });
  const router = useRouter();

  const handleQuickLogin = (selectedRole: string) => {
    const defaultUser = {
      id: '60c72b2f9b1d8b2d88888888',
      name: `Bypass ${selectedRole}`,
      email: `${selectedRole.toLowerCase()}-bypass@aquiz.com`,
      role: selectedRole
    };
    window.localStorage.setItem('aq_token', `bypass_token_${selectedRole}`);
    window.localStorage.setItem('aq_user', JSON.stringify(defaultUser));
    router.push('/');
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState({ loading: true, message: 'Signing in...' });

    // Try Appwrite first, then fallback to backend local auth
    try {
      // Delete any existing session first
      try { await account.deleteSession('current'); } catch {}
      await account.createEmailPasswordSession(email, password);
      const jwtResponse = await account.createJWT();
      const appwriteToken = jwtResponse.jwt;

      const response = await fetch(`${backendUrl}/api/v1/auth/appwrite-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appwriteToken}`
        }
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Unable to login via Appwrite');

      window.localStorage.setItem('aq_token', result.token);
      window.localStorage.setItem('aq_user', JSON.stringify(result.user));
      setState({ loading: false, message: 'Login successful (Appwrite).', user: result.user });
      router.push('/');
      return;
    } catch (appErr: any) {
      // Fallback to backend local login
      try {
        setState({ loading: true, message: 'Appwrite failed, attempting backend login...' });
        const resp = await fetch(`${backendUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.message || 'Backend login failed');
        window.localStorage.setItem('aq_token', data.token);
        window.localStorage.setItem('aq_user', JSON.stringify(data.user));
        setState({ loading: false, message: 'Login successful (backend).', user: data.user });
        router.push('/');
        return;
      } catch (backendErr: any) {
        setState({ loading: false, message: `Login failed. ${appErr?.message || ''} ${backendErr?.message || ''}` });
        return;
      }
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState({ loading: true, message: 'Creating account...' });

    // Try Appwrite registration first, fallback to backend register
    try {
      await account.create(ID.unique(), email, password, name);
      await account.createEmailPasswordSession(email, password);
      await account.updatePrefs({ role });
      const jwtResponse = await account.createJWT();
      const appwriteToken = jwtResponse.jwt;

      const response = await fetch(`${backendUrl}/api/v1/auth/appwrite-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appwriteToken}`
        }
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Unable to register via Appwrite');

      window.localStorage.setItem('aq_token', result.token);
      window.localStorage.setItem('aq_user', JSON.stringify(result.user));
      setState({ loading: false, message: 'Registration successful (Appwrite).', user: result.user });
      router.push('/');
      return;
    } catch (appErr: any) {
      // Fallback to backend register
      try {
        setState({ loading: true, message: 'Appwrite registration failed, attempting backend register...' });
        const resp = await fetch(`${backendUrl}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, role })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.message || 'Backend registration failed');
        window.localStorage.setItem('aq_token', data.token);
        window.localStorage.setItem('aq_user', JSON.stringify(data.user));
        setState({ loading: false, message: 'Registration successful (backend).', user: data.user });
        router.push('/');
        return;
      } catch (backendErr: any) {
        setState({ loading: false, message: `Registration failed. ${appErr?.message || ''} ${backendErr?.message || ''}` });
        return;
      }
    }
  };

  return (
    <main style={{ padding: '2rem', maxWidth: '640px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>AQuiz — Access Portal</h1>

      {/* Role Bypass Selector */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.08) 0%, rgba(6, 182, 212, 0.08) 100%)',
        border: '1px solid rgba(168, 85, 247, 0.2)',
        borderRadius: '12px',
        padding: '1.5rem',
        marginBottom: '2rem',
        textAlign: 'center'
      }}>
        <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem', color: '#fff', fontWeight: 700 }}>Quick Login Bypass</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1rem' }}>
          {['Student', 'Teacher', 'Parent', 'Admin'].map(r => (
            <button
              key={r}
              type="button"
              onClick={() => handleQuickLogin(r)}
              style={{
                padding: '0.75rem 0.5rem',
                borderRadius: '8px',
                border: '1.5px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(15, 11, 28, 0.6)',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.9rem',
                transition: 'all 0.2s ease',
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.6)';
                e.currentTarget.style.boxShadow = '0 0 10px rgba(168, 85, 247, 0.2)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', margin: 0, fontFamily: 'monospace' }}>
          Backend URL: {backendUrl}
        </p>
      </div>

      <div style={{ marginBottom: '1rem', textAlign: 'center' }}>
        <button type="button" onClick={() => setMode('login')} style={{ marginRight: '1rem' }}>
          Login
        </button>
        <button type="button" onClick={() => setMode('register')}>
          Register
        </button>
      </div>

      <form onSubmit={mode === 'login' ? handleLogin : handleRegister}>
        {mode === 'register' && (
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem' }}
            />
          </div>
        )}

        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem' }}
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem' }}
          />
        </div>

        {mode === 'register' && (
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="role">Role</label>
            <select
              id="role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem' }}
            >
              <option value="Student">Student</option>
              <option value="Teacher">Teacher</option>
              <option value="Parent">Parent</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
        )}

        <button type="submit" disabled={state.loading} style={{ padding: '0.75rem 1.25rem' }}>
          {state.loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {state.message && (
        <p style={{ marginTop: '1rem', color: state.user ? 'green' : 'red' }}>{state.message}</p>
      )}

      {state.user && (
        <div style={{ marginTop: '1.5rem', padding: '1rem', border: '1px solid #ddd', borderRadius: '8px' }}>
          <h2>User profile</h2>
          <p><strong>Id:</strong> {state.user.id}</p>
          <p><strong>Name:</strong> {state.user.name}</p>
          <p><strong>Email:</strong> {state.user.email}</p>
          <p><strong>Role:</strong> {state.user.role}</p>
        </div>
      )}
    </main>
  );
}
