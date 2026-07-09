"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ArrowLeft, Send } from "lucide-react";

import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();

export default function AssignQuizPage() {
  const router = useRouter();
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignQuizId, setAssignQuizId] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAssignQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = window.localStorage.getItem('aq_token');
    if (!token) {
      setReportMessage('Session expired. Please log in again.');
      return;
    }
    setLoading(true);
    setReportMessage('');
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/${assignQuizId}/assign`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: assignStudentId })
      });
      const result = await response.json();
      if (response.ok) {
        setIsSuccess(true);
        setReportMessage('Quiz assigned successfully to student.');
        setAssignStudentId('');
        setAssignQuizId('');
      } else {
        setIsSuccess(false);
        setReportMessage(result.message || 'Assign failed');
      }
    } catch (error: any) {
      setIsSuccess(false);
      setReportMessage(error.message || 'Assign failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#06040a",
      color: "#f8fafc",
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      padding: "40px 20px"
    }}>
      {/* Background glow highlights */}
      <div style={{
        position: 'fixed',
        width: '600px',
        height: '600px',
        borderRadius: '50%',
        filter: 'blur(140px)',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.12,
        background: 'radial-gradient(circle, #f97316 0%, transparent 70%)',
        bottom: '-10%',
        right: '-10%'
      }}></div>

      <div style={{ maxWidth: "600px", margin: "0 auto", position: "relative", zIndex: 1 }}>
        
        {/* Header bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", marginBottom: "8px" }}>
              <CheckCircle2 size={16} color="#f97316" />
              <span style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Teacher Dashboard</span>
            </div>
            <h1 style={{
              fontSize: "2.4rem",
              fontWeight: 800,
              fontFamily: "'Outfit', sans-serif",
              background: "linear-gradient(135deg, #ffffff 10%, #fdba74 90%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>Assign Quiz</h1>
          </div>
          
          <button 
            onClick={() => router.push('/')} 
            className="outline-btn"
            style={{ display: "flex", alignItems: "center", gap: "8px" }}
          >
            <ArrowLeft size={16} />
            <span>Go Back</span>
          </button>
        </div>

        {/* Form container */}
        <div className="glass" style={{ padding: "30px", background: "rgba(15, 11, 28, 0.45)" }}>
          <form onSubmit={handleAssignQuiz} style={{ display: 'grid', gap: '20px' }}>
            <div style={{ display: 'grid', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Student ID</label>
              <input 
                required
                value={assignStudentId} 
                onChange={e => setAssignStudentId(e.target.value)} 
                placeholder="Target student ObjectId" 
              />
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Quiz ID</label>
              <input 
                required
                value={assignQuizId} 
                onChange={e => setAssignQuizId(e.target.value)} 
                placeholder="Quiz ObjectId to assign" 
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "20px", justifyContent: "space-between", marginTop: "10px" }}>
              <div>
                {reportMessage && (
                  <p style={{ 
                    color: isSuccess ? "var(--accent)" : "var(--danger)", 
                    fontWeight: 600,
                    fontSize: "0.9rem"
                  }}>{reportMessage}</p>
                )}
              </div>
              
              <button 
                type="submit"
                disabled={loading}
                className="action-btn" 
                style={{ 
                  padding: "10px 24px", 
                  background: "linear-gradient(135deg, var(--warning), var(--primary))",
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span>{loading ? 'Assigning...' : 'Assign Quiz'}</span>
                <Send size={16} />
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}
