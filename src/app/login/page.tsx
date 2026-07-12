'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();

type LoginMethod = 'otp' | 'admin';

export default function LoginPage() {
  const [method, setMethod] = useState<LoginMethod>('otp');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Student');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'error' | 'success'>('error');
  const router = useRouter();

  // Send OTP handler
  const handleSendOTP = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Failed to send verification code.');

      setStep('otp');
      setMessageType('success');
      setMessage('Verification code sent! Please check your email or console logs.');
    } catch (err: any) {
      setMessageType('error');
      setMessage(err.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP handler
  const handleVerifyOTP = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !otp) return;

    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, role })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Invalid or expired verification code.');

      window.localStorage.setItem('aq_token', result.token);
      window.localStorage.setItem('aq_user', JSON.stringify(result.user));
      setMessageType('success');
      setMessage('Login successful!');
      router.push('/');
    } catch (err: any) {
      setMessageType('error');
      setMessage(err.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // Admin Password Login handler
  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Invalid Admin credentials.');

      if (result.user.role !== 'Admin') {
        throw new Error('Only administrator accounts can use password login.');
      }

      window.localStorage.setItem('aq_token', result.token);
      window.localStorage.setItem('aq_user', JSON.stringify(result.user));
      setMessageType('success');
      setMessage('Admin login successful!');
      router.push('/');
    } catch (err: any) {
      setMessageType('error');
      setMessage(err.message || 'Admin login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{
      minHeight: '100vh',
      background: '#07050c',
      color: '#e2e8f0',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Ambient background glows */}
      <div style={{ position: 'absolute', width: '500px', height: '500px', background: '#a855f7', opacity: 0.08, borderRadius: '50%', filter: 'blur(100px)', top: '-10%', left: '-10%', pointerEvents: 'none' }}></div>
      <div style={{ position: 'absolute', width: '400px', height: '400px', background: '#06b6d4', opacity: 0.05, borderRadius: '50%', filter: 'blur(100px)', bottom: '-10%', right: '-10%', pointerEvents: 'none' }}></div>

      <div style={{
        width: '100%',
        maxWidth: '460px',
        background: 'rgba(15, 11, 28, 0.8)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(168, 85, 247, 0.15)',
        borderRadius: '20px',
        padding: '40px 32px',
        boxShadow: '0 20px 80px rgba(0,0,0,0.5)',
        position: 'relative',
        zIndex: 1
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #a855f7, #06b6d4)',
            color: 'white',
            fontWeight: 900,
            fontSize: '1.25rem',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
            boxShadow: '0 0 20px rgba(168, 85, 247, 0.3)'
          }}>AQ</div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'white', margin: '0 0 8px 0', letterSpacing: '-0.5px' }}>Access Portal</h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0 }}>Sign in to continue to your dashboard</p>
        </div>

        {/* Tab Buttons */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '10px',
          padding: '4px',
          marginBottom: '28px'
        }}>
          <button
            type="button"
            onClick={() => { setMethod('otp'); setStep('email'); setMessage(''); }}
            style={{
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              background: method === 'otp' ? 'rgba(168, 85, 247, 0.15)' : 'transparent',
              color: method === 'otp' ? 'white' : '#64748b',
              transition: 'all 0.2s ease'
            }}
          >
            OTP Login (User)
          </button>
          <button
            type="button"
            onClick={() => { setMethod('admin'); setMessage(''); }}
            style={{
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              background: method === 'admin' ? 'rgba(168, 85, 247, 0.15)' : 'transparent',
              color: method === 'admin' ? 'white' : '#64748b',
              transition: 'all 0.2s ease'
            }}
          >
            Admin Login
          </button>
        </div>

        {/* Messaging */}
        {message && (
          <div style={{
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '0.85rem',
            marginBottom: '20px',
            background: messageType === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
            border: `1px solid ${messageType === 'error' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'}`,
            color: messageType === 'error' ? '#f87171' : '#34d399'
          }}>
            {message}
          </div>
        )}

        {/* Forms */}
        {method === 'otp' ? (
          /* OTP Login Form */
          step === 'email' ? (
            <form onSubmit={handleSendOTP}>
              <div style={{ marginBottom: '20px' }}>
                <label htmlFor="email" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Email Address</label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1.5px solid rgba(255,255,255,0.08)',
                    color: 'white',
                    outline: 'none',
                    fontSize: '0.95rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: '28px' }}>
                <label htmlFor="role" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Select Role</label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: 'rgba(15, 11, 28, 0.95)',
                    border: '1.5px solid rgba(255,255,255,0.08)',
                    color: 'white',
                    outline: 'none',
                    fontSize: '0.95rem',
                    cursor: 'pointer',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="Student">Student</option>
                  <option value="Teacher">Teacher</option>
                  <option value="Parent">Parent</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #a855f7, #6366f1)',
                  border: 'none',
                  color: 'white',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 20px rgba(168, 85, 247, 0.25)',
                  transition: 'all 0.2s ease'
                }}
              >
                {loading ? 'Sending Code...' : 'Send Verification Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP}>
              <div style={{ marginBottom: '20px', textAlign: 'center' }}>
                <p style={{ fontSize: '0.9rem', color: '#94a3b8', margin: '0 0 16px 0' }}>
                  We sent a 6-digit code to <strong style={{ color: 'white' }}>{email}</strong>
                </p>
                <label htmlFor="otp" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Enter 6-Digit OTP</label>
                <input
                  id="otp"
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1.5px solid rgba(168, 85, 247, 0.4)',
                    color: 'white',
                    outline: 'none',
                    fontSize: '1.5rem',
                    letterSpacing: '12px',
                    textAlign: 'center',
                    boxSizing: 'border-box',
                    fontFamily: 'monospace'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  border: 'none',
                  color: 'white',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 20px rgba(16, 185, 129, 0.25)',
                  transition: 'all 0.2s ease',
                  marginBottom: '14px'
                }}
              >
                {loading ? 'Verifying...' : 'Verify & Sign In'}
              </button>

              <button
                type="button"
                onClick={() => setStep('email')}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  textDecoration: 'underline'
                }}
              >
                Change Email or Role
              </button>
            </form>
          )
        ) : (
          /* Admin Password Form */
          <form onSubmit={handleAdminLogin}>
            <div style={{ marginBottom: '20px' }}>
              <label htmlFor="adminEmail" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Admin Email</label>
              <input
                id="adminEmail"
                type="email"
                placeholder="admin@aquiz.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1.5px solid rgba(255,255,255,0.08)',
                  color: 'white',
                  outline: 'none',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ marginBottom: '28px' }}>
              <label htmlFor="adminPassword" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Password</label>
              <input
                id="adminPassword"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1.5px solid rgba(255,255,255,0.08)',
                  color: 'white',
                  outline: 'none',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #a855f7, #6366f1)',
                border: 'none',
                color: 'white',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: 'pointer',
                boxShadow: '0 4px 20px rgba(168, 85, 247, 0.25)',
                transition: 'all 0.2s ease'
              }}
            >
              {loading ? 'Logging In...' : 'Verify Admin Password'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
