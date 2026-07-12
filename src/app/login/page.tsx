'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();

export default function LoginPage() {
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

  const roles = [
    { name: 'Student', description: 'Access practice tests, study resources, and detailed performance reports.', color: '#06b6d4', icon: '🎓' },
    { name: 'Teacher', description: 'Create and assign custom quizzes, grade active tests, and review reports.', color: '#a855f7', icon: '📝' },
    { name: 'Parent', description: 'Check student exam history, track progress charts, and observe reports.', color: '#10b981', icon: '👥' },
    { name: 'Admin', description: 'Manage categories, seed databases, and customize general parameters.', color: '#f59e0b', icon: '⚙️' }
  ];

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
        maxWidth: '800px',
        background: 'rgba(15, 11, 28, 0.8)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(168, 85, 247, 0.15)',
        borderRadius: '24px',
        padding: '48px 40px',
        boxShadow: '0 20px 80px rgba(0,0,0,0.5)',
        position: 'relative',
        zIndex: 1
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #a855f7, #06b6d4)',
            color: 'white',
            fontWeight: 900,
            fontSize: '1.4rem',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
            boxShadow: '0 0 20px rgba(168, 85, 247, 0.3)'
          }}>AQ</div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: 'white', margin: '0 0 8px 0', letterSpacing: '-0.5px' }}>Quick Access Portal</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', margin: 0 }}>Select your role below to log in instantly</p>
        </div>

        {/* Roles Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '16px'
        }}>
          {roles.map(r => (
            <button
              key={r.name}
              type="button"
              onClick={() => handleQuickLogin(r.name)}
              style={{
                textAlign: 'left',
                padding: '24px',
                borderRadius: '16px',
                border: '1.5px solid rgba(255, 255, 255, 0.05)',
                background: 'rgba(255, 255, 255, 0.02)',
                color: 'white',
                cursor: 'pointer',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                height: '100%',
                boxSizing: 'border-box'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = r.color;
                e.currentTarget.style.background = `rgba(${r.name === 'Student' ? '6, 182, 212' : r.name === 'Teacher' ? '168, 85, 247' : r.name === 'Parent' ? '16, 185, 129' : '245, 158, 11'}, 0.06)`;
                e.currentTarget.style.boxShadow = `0 10px 30px rgba(${r.name === 'Student' ? '6, 182, 212' : r.name === 'Teacher' ? '168, 85, 247' : r.name === 'Parent' ? '16, 185, 129' : '245, 158, 11'}, 0.15)`;
                e.currentTarget.style.transform = 'translateY(-4px)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div style={{
                fontSize: '2rem',
                lineHeight: 1
              }}>{r.icon}</div>
              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                margin: 0,
                color: r.color
              }}>{r.name}</h3>
              <p style={{
                fontSize: '0.85rem',
                color: '#94a3b8',
                margin: 0,
                lineHeight: 1.5
              }}>{r.description}</p>
            </button>
          ))}
        </div>

        {/* Footer info */}
        <p style={{
          textAlign: 'center',
          color: 'rgba(255, 255, 255, 0.3)',
          fontSize: '0.8rem',
          marginTop: '36px',
          marginBottom: 0,
          fontFamily: 'monospace'
        }}>
          Connected to: {backendUrl}
        </p>
      </div>
    </main>
  );
}
