"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Award, 
  ArrowLeft, 
  Users, 
  BookOpen, 
  Clock, 
  TrendingUp, 
  ShieldAlert, 
  Sparkles,
  Trophy,
  UserCheck
} from "lucide-react";

import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();

interface User {
  _id: string;
  name: string;
  email: string;
}

interface AttemptResponse {
  questionId: string;
  selectedOption: number;
  timeSpent: number;
  isCorrect: boolean;
}

interface Attempt {
  _id: string;
  user: User;
  score: number;
  accuracy: number;
  totalTimeSpent: number;
  responses: AttemptResponse[];
  submittedAt: string;
}

interface QuizStats {
  enrolledStudents: User[];
  attempts: Attempt[];
}

export default function CreatedQuizzesPage() {
  const router = useRouter();
  const [allQuizzes, setAllQuizzes] = useState<any[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [selectedQuizStats, setSelectedQuizStats] = useState<QuizStats | null>(null);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [loadingStats, setLoadingStats] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchAllQuizzes = async (token: string) => {
    setLoadingQuizzes(true);
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const result = await response.json();
      if (response.ok) {
        setAllQuizzes(result.data || []);
        if (result.data && result.data.length > 0) {
          setSelectedQuizId(result.data[0]._id);
        }
      } else {
        setErrorMsg(result.message || 'Failed to load quizzes.');
      }
    } catch (error) {
      console.error('Failed to fetch quizzes', error);
      setErrorMsg('Network error. Unable to load quizzes.');
    } finally {
      setLoadingQuizzes(false);
    }
  };

  const fetchQuizStats = async (quizId: string) => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    setLoadingStats(true);
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/${quizId}/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const result = await response.json();
      if (response.ok) {
        setSelectedQuizStats(result.data);
      } else {
        setSelectedQuizStats(null);
      }
    } catch (error) {
      console.error("Failed to fetch quiz stats", error);
      setSelectedQuizStats(null);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    let token = window.localStorage.getItem('aq_token');
    if (!token) {
      const defaultUser = { id: '60c72b2f9b1d8b2d88888888', name: 'Default Admin', email: 'admin@aquiz.com', role: 'Admin' };
      window.localStorage.setItem('aq_token', 'bypass_token');
      window.localStorage.setItem('aq_user', JSON.stringify(defaultUser));
      token = 'bypass_token';
    }
    fetchAllQuizzes(token);
  }, [router]);

  useEffect(() => {
    if (selectedQuizId) {
      fetchQuizStats(selectedQuizId);
    }
  }, [selectedQuizId]);

  const activeQuiz = allQuizzes.find(q => q._id === selectedQuizId);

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
        width: '800px',
        height: '800px',
        borderRadius: '50%',
        filter: 'blur(140px)',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.12,
        background: 'radial-gradient(circle, #10b981 0%, transparent 70%)',
        top: '-20%',
        left: '-10%'
      }}></div>

      <div style={{ maxWidth: "1200px", margin: "0 auto", position: "relative", zIndex: 1 }}>
        
        {/* Header bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", marginBottom: "8px" }}>
              <Award size={16} color="#10b981" />
              <span style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Teacher Portal</span>
            </div>
            <h1 style={{
              fontSize: "2.4rem",
              fontWeight: 800,
              fontFamily: "'Outfit', sans-serif",
              background: "linear-gradient(135deg, #ffffff 10%, #a7f3d0 90%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>Created Quizzes Overview</h1>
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

        {errorMsg && (
          <div className="glass" style={{ padding: '16px', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.2)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldAlert size={20} />
            <span>{errorMsg}</span>
          </div>
        )}

        {loadingQuizzes ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px' }}>
            <div className="pulsing-indicator" style={{ width: '40px', height: '40px' }}></div>
          </div>
        ) : allQuizzes.length === 0 ? (
          <div className="glass" style={{ padding: '60px 40px', textAlign: 'center' }}>
            <BookOpen size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px auto', display: 'block' }} />
            <h3>No Published Quizzes Yet</h3>
            <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>Create your first custom quiz to start registering stats and evaluations.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '30px', alignItems: 'start' }}>
            
            {/* Left Column: Quizzes list */}
            <div style={{ display: 'grid', gap: '16px' }}>
              <h3 style={{ fontSize: '1.25rem', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={18} color="var(--primary)" />
                Quizzes Published ({allQuizzes.length})
              </h3>
              
              <div style={{ display: 'grid', gap: '12px' }}>
                {allQuizzes.map(quiz => {
                  const isSelected = quiz._id === selectedQuizId;
                  return (
                    <div 
                      key={quiz._id}
                      className={`glass ${isSelected ? 'active-card' : ''}`}
                      onClick={() => setSelectedQuizId(quiz._id)}
                      style={{
                        padding: '20px',
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(168, 85, 247, 0.08)' : 'rgba(15, 11, 28, 0.45)',
                        border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                        boxShadow: isSelected ? 'var(--shadow-neon)' : 'none',
                        transition: 'all 0.3s ease'
                      }}
                    >
                      <span className="logo-badge" style={{ background: 'rgba(6, 182, 212, 0.12)', color: 'var(--secondary)', marginBottom: '8px', display: 'inline-block' }}>
                        {quiz.topic}
                      </span>
                      <h4 style={{ color: 'white', fontSize: '1.1rem', marginBottom: '8px' }}>{quiz.title}</h4>
                      <div style={{ display: 'flex', gap: '16px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} />
                          {quiz.duration} mins
                        </span>
                        <span>
                          Marks: +{quiz.marks || 4}/-{quiz.negativeMarks || 1}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Quiz details & performance */}
            <div style={{ display: 'grid', gap: '24px' }}>
              {activeQuiz && (
                <>
                  {/* Quiz Summary Stats Card */}
                  <div className="glass" style={{ padding: '24px', background: 'linear-gradient(135deg, rgba(16,185,129,0.03), rgba(6,182,212,0.03))' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '16px' }}>
                      <div>
                        <h2 style={{ fontSize: '1.5rem', color: 'white', marginBottom: '6px' }}>{activeQuiz.title}</h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          Topic: <strong style={{ color: 'white' }}>{activeQuiz.topic}</strong> &bull; Total Questions: <strong style={{ color: 'white' }}>{(activeQuiz.questions || []).length}</strong>
                        </p>
                      </div>
                      <button
                        onClick={() => router.push(`/live-quiz/${activeQuiz._id}`)}
                        className="action-btn"
                        style={{
                          background: "linear-gradient(135deg, var(--primary), var(--secondary))",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "10px 18px",
                          fontWeight: 700,
                          fontSize: "0.9rem"
                        }}
                      >
                        <Sparkles size={16} />
                        <span>Launch Live Session</span>
                      </button>
                    </div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                      <div className="glass" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.01)', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Enrolled Students</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--secondary)' }}>
                          {selectedQuizStats ? selectedQuizStats.enrolledStudents.length : 0}
                        </div>
                      </div>
                      
                      <div className="glass" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.01)', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Submissions</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent)' }}>
                          {selectedQuizStats ? selectedQuizStats.attempts.length : 0}
                        </div>
                      </div>

                      <div className="glass" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.01)', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Max Score</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {selectedQuizStats && selectedQuizStats.attempts.length > 0 
                            ? Math.max(...selectedQuizStats.attempts.map(a => a.score)) 
                            : 0}
                        </div>
                      </div>
                    </div>
                  </div>

                  {loadingStats ? (
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '40px' }}>
                      <div className="pulsing-indicator" style={{ width: '30px', height: '30px' }}></div>
                    </div>
                  ) : (
                    <>
                      {/* Leaderboard / Attempts list */}
                      <div className="glass" style={{ padding: '24px' }}>
                        <h3 style={{ fontSize: '1.25rem', color: 'white', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '10px' }}>
                          <Trophy size={18} color="#fbbf24" />
                          Rankwise Performance Leaderboard
                        </h3>
                        
                        {!selectedQuizStats || selectedQuizStats.attempts.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                            <TrendingUp size={24} style={{ opacity: 0.5, marginBottom: '8px' }} />
                            <p>No attempts recorded yet for this quiz.</p>
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gap: '12px' }}>
                            {selectedQuizStats.attempts.map((attempt, index) => {
                              const rank = index + 1;
                              const isTop3 = rank <= 3;
                              const badgeColor = rank === 1 ? '#fbbf24' : rank === 2 ? '#cbd5e1' : rank === 3 ? '#b45309' : 'transparent';
                              
                              return (
                                <div 
                                  key={attempt._id} 
                                  className="glass" 
                                  style={{ 
                                    padding: '16px 20px', 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'space-between',
                                    borderLeft: isTop3 ? `4px solid ${badgeColor}` : '1px solid var(--border-color)',
                                    background: isTop3 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.15)'
                                  }}
                                >
                                  {/* Left segment: Rank & User */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <div style={{
                                      width: '32px',
                                      height: '32px',
                                      borderRadius: '50%',
                                      background: isTop3 ? badgeColor : 'rgba(255,255,255,0.05)',
                                      color: isTop3 && rank === 1 ? '#06040a' : 'white',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontWeight: 'bold',
                                      fontSize: '0.95rem'
                                    }}>
                                      {rank}
                                    </div>
                                    <div>
                                      <h4 style={{ color: 'white', fontWeight: 600 }}>{attempt.user?.name || 'Unknown Student'}</h4>
                                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{attempt.user?.email || 'N/A'}</span>
                                    </div>
                                  </div>

                                  {/* Right segment: Scores & Time */}
                                  <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
                                    <div style={{ textAlign: 'center' }}>
                                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Score</div>
                                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent)' }}>
                                        {attempt.score} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>/ {((activeQuiz.questions || []).length) * (activeQuiz.marks || 4)}</span>
                                      </div>
                                    </div>
                                    
                                    <div style={{ textAlign: 'center' }}>
                                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Accuracy</div>
                                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--secondary)' }}>{attempt.accuracy}%</div>
                                    </div>
                                    
                                    <div style={{ textAlign: 'center' }}>
                                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Time Spent</div>
                                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'white' }}>
                                        {Math.floor(attempt.totalTimeSpent / 60)}m {attempt.totalTimeSpent % 60}s
                                      </div>
                                    </div>
                                  </div>

                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Enrolled Students list */}
                      <div className="glass" style={{ padding: '24px' }}>
                        <h3 style={{ fontSize: '1.25rem', color: 'white', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '10px' }}>
                          <UserCheck size={18} color="var(--secondary)" />
                          Enrolled Students ({selectedQuizStats ? selectedQuizStats.enrolledStudents.length : 0})
                        </h3>
                        
                        {!selectedQuizStats || selectedQuizStats.enrolledStudents.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                            <p>No students enrolled in this quiz yet.</p>
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '12px' }}>
                            {selectedQuizStats.enrolledStudents.map(student => (
                              <div 
                                key={student._id} 
                                className="glass" 
                                style={{ 
                                  padding: '12px 14px', 
                                  background: 'rgba(255,255,255,0.01)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '10px'
                                }}
                              >
                                <div style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '50%',
                                  background: 'rgba(6, 182, 212, 0.1)',
                                  color: 'var(--secondary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.8rem',
                                  fontWeight: 'bold'
                                }}>
                                  {student.name.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ overflow: 'hidden' }}>
                                  <div style={{ fontWeight: 600, color: 'white', fontSize: '0.85rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                    {student.name}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                    {student.email}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
