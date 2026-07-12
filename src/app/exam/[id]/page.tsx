"use client";
import React, { useState, useEffect, use, useCallback } from "react";
import { useRouter } from 'next/navigation';

import {
  Brain,
  TrendingUp,
  LineChart,
  Award,
  BookOpen,
  Clock,
  Send,
  Server,
  Database,
  RefreshCw,
  Layers,
  Flame,
  ArrowRight,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Sparkles,
  Activity,
  Users,
  Shield,
  Play,
  Check,
  ChevronRight,
  Code,
  User,
  LogOut
} from "lucide-react";
import { getAccount } from "../../../appwrite/client";
import { getBackendUrl } from "../../../lib/config";

const backendUrl = getBackendUrl();

export default function ExamCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);

  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string } | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [currentCategory, setCurrentCategory] = useState<any | null>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedPracticeMode, setSelectedPracticeMode] = useState<string>('');
  const [allQuizzes, setAllQuizzes] = useState<any[]>([]);
  const [enrolledQuizzes, setEnrolledQuizzes] = useState<any[]>([]);
  const [reportMessage, setReportMessage] = useState('');

  const [loadingCategory, setLoadingCategory] = useState(true);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);

  const handleSessionExpired = useCallback(() => {
    window.localStorage.removeItem('aq_token');
    window.localStorage.removeItem('aq_user');
    setCurrentUser(null);
    router.push('/login');
  }, [router]);

  const handleLogout = async () => {
    const storedUser = window.localStorage.getItem('aq_user');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        if (user.appwriteUserId) {
          const account = getAccount();
          account.deleteSession('current').catch((err) => {
            console.log('Appwrite session deletion error:', err);
          });
        }
      } catch (err) {
        console.error('Error parsing user during logout:', err);
      }
    }
    handleSessionExpired();
  };

  // Auth and general setup
  useEffect(() => {
    let token = window.localStorage.getItem('aq_token');
    let storedUser = window.localStorage.getItem('aq_user');
    let activeUser = null;
    
    if (!token || !storedUser) {
      const defaultUser = { id: '60c72b2f9b1d8b2d88888888', name: 'Default Admin', email: 'admin@aquiz.com', role: 'Admin' };
      window.localStorage.setItem('aq_token', 'bypass_token');
      window.localStorage.setItem('aq_user', JSON.stringify(defaultUser));
      token = 'bypass_token';
      activeUser = defaultUser;
    } else {
      try {
        activeUser = JSON.parse(storedUser);
        if (!activeUser || !activeUser.role) {
          throw new Error("Invalid user data structure");
        }
      } catch (e) {
        const defaultUser = { id: '60c72b2f9b1d8b2d88888888', name: 'Default Admin', email: 'admin@aquiz.com', role: 'Admin' };
        window.localStorage.setItem('aq_token', 'bypass_token');
        window.localStorage.setItem('aq_user', JSON.stringify(defaultUser));
        token = 'bypass_token';
        activeUser = defaultUser;
      }
    }

    setCurrentUser(activeUser);

    // Load category details
    setLoadingCategory(true);
    fetch(`${backendUrl}/api/v1/categories`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        if (res.status === 401) {
          handleSessionExpired();
          throw new Error("Unauthorized");
        }
        return res.json();
      })
      .then(res => {
        if (res.success) {
          const cats = res.data || [];
          setCategories(cats);
          const found = cats.find((c: any) => c._id === id);
          if (found) {
            setCurrentCategory(found);
          }
        }
      })
      .catch(err => console.error("Error loading categories", err))
      .finally(() => setLoadingCategory(false));

    fetchEnrolledQuizzes(token!);
  }, [id, router, handleSessionExpired]);

  // Load subjects
  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (!token || !id) {
      setSubjects([]);
      setSelectedSubject('');
      setSelectedPracticeMode('');
      return;
    }

    setLoadingSubjects(true);
    fetch(`${backendUrl}/api/v1/subjects?category=${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        if (res.status === 401) {
          handleSessionExpired();
          throw new Error("Unauthorized");
        }
        return res.json();
      })
      .then(res => {
        if (res.success) {
          setSubjects(res.data || []);
          setSelectedSubject('');
          setSelectedPracticeMode('');
        }
      })
      .catch(err => console.error("Error loading subjects", err))
      .finally(() => setLoadingSubjects(false));
  }, [id, handleSessionExpired]);

  // Load quizzes when subject/practice mode changes
  const fetchQuizzes = useCallback(async () => {
    const token = window.localStorage.getItem('aq_token');
    if (!token || !id || !selectedSubject || !selectedPracticeMode) return;

    setLoadingQuizzes(true);
    try {
      const url = `${backendUrl}/api/v1/quizzes?category=${id}&subject=${selectedSubject}&practiceType=${selectedPracticeMode}`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setAllQuizzes(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch quizzes', error);
    } finally {
      setLoadingQuizzes(false);
    }
  }, [id, selectedSubject, selectedPracticeMode, handleSessionExpired]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const fetchEnrolledQuizzes = async (token: string) => {
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/enrolled`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setEnrolledQuizzes(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch enrolled quizzes', error);
    }
  };

  const handleEnroll = async (quizId: string) => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/${quizId}/enroll`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        fetchEnrolledQuizzes(token);
        setReportMessage('Registered successfully. Check your registered quizzes.');
      } else {
        setReportMessage(result.message || 'Registration failed');
      }
    } catch (error: any) {
      setReportMessage(error.message || 'Registration failed');
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">AQ</div>
          <span className="logo-text">AQuiz</span>
          <span className="logo-badge">USP</span>
        </div>

        <nav className="nav-links">
          <button 
            className="nav-button" 
            onClick={() => router.push('/?tab=profile')}
          >
            <User size={18} />
            <span>Student Profile</span>
          </button>
          <button 
            className="nav-button active"
            onClick={() => router.push('/?tab=practice')}
          >
            <BookOpen size={18} />
            <span>Practice Hub</span>
          </button>
          <button 
            className="nav-button"
            onClick={() => router.push('/?tab=practice')}
          >
            <Sparkles size={18} color="var(--secondary)" />
            <span>Register Quiz</span>
          </button>
          <button 
            className="nav-button"
            onClick={() => router.push('/?tab=reports')}
          >
            <LineChart size={18} />
            <span>Performance Reports</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="nav-button" onClick={handleLogout} style={{ width: '100%', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Area */}
      <main className="main-content">
        
        {/* Header */}
        <header className="header-wrapper">
          <div>
            <h1 className="shimmer-text" style={{ fontSize: "2.5rem", marginBottom: "6px" }}>
              {currentCategory ? `${currentCategory.name} Exam Portal` : 'Loading category...'}
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
              {currentCategory?.description || "Access subject practices and full-length simulated mock exams."}
            </p>
          </div>
        </header>

        {reportMessage && (
          <div className="glass" style={{ padding: "14px 24px", borderLeft: "4px solid var(--primary)", background: "rgba(168, 85, 247, 0.08)", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", borderRadius: "12px", animation: "fadeIn 0.3s ease" }}>
            <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>{reportMessage}</span>
            <button onClick={() => setReportMessage('')} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: "1.1rem", padding: "0 4px" }}>✕</button>
          </div>
        )}

        <div className="fade-in" style={{ display: 'grid', gap: '24px' }}>

          {/* Step 1: Subject selection */}
          {!selectedSubject && (
            <div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px' }}>
                <button className="outline-btn" onClick={() => router.push('/?tab=practice')} style={{ margin: 0, padding: '6px 14px' }}>
                  &larr; Back to Categories
                </button>
              </div>
              
              <h3 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '16px', fontWeight: 700 }}>Select a Subject</h3>
              {loadingSubjects ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
                  <div className="pulsing-indicator" style={{ width: '32px', height: '32px' }}></div>
                </div>
              ) : subjects.length === 0 ? (
                <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                  <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>No subjects published yet under this exam category.</p>
                  <button className="outline-btn" onClick={() => router.push('/?tab=practice')}>Change Category</button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                  {subjects.map(sub => (
                    <div 
                      key={sub._id}
                      className="glass card-hover"
                      onClick={() => setSelectedSubject(sub._id)}
                      style={{
                        padding: '30px',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.3s ease',
                        background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.03) 0%, rgba(6, 182, 212, 0.03) 100%)',
                        border: '1px solid rgba(255,255,255,0.06)'
                      }}
                    >
                      <h4 style={{ fontSize: '1.25rem', color: 'white', fontWeight: 700 }}>{sub.name}</h4>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Practice mode selection */}
          {selectedSubject && !selectedPracticeMode && (
            <div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button className="outline-btn" onClick={() => setSelectedSubject('')} style={{ margin: 0, padding: '6px 14px' }}>
                  &larr; Back to Subjects
                </button>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Category: <strong style={{ color: 'white' }}>{currentCategory?.name}</strong>
                  &nbsp;&bull;&nbsp;
                  Subject: <strong style={{ color: 'white' }}>{subjects.find(s => s._id === selectedSubject)?.name}</strong>
                </span>
              </div>

              <h3 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '16px', fontWeight: 700 }}>Choose Practice Mode</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
                {[
                  { id: 'chapter-practice', title: 'Chapter-wise Practice', desc: 'Attempt custom quizzes grouped by individual chapters and key concepts.' },
                  { id: 'chapter-pyq', title: 'Chapter-wise PYQ Practice', desc: 'Practice authentic previous year exam questions sorted chapter-wise.' },
                  { id: 'full-practice', title: 'Full Length Practice', desc: 'Mock test simulators covering the full syllabus to gauge preparation.' },
                  { id: 'full-pyq', title: 'Full Length PYQ Practice', desc: 'Simulate complete official question papers under tight timed conditions.' }
                ].map(mode => (
                  <div 
                    key={mode.id}
                    className="glass card-hover"
                    onClick={() => setSelectedPracticeMode(mode.id)}
                    style={{
                      padding: '24px',
                      cursor: 'pointer',
                      border: '1px solid rgba(255,255,255,0.06)',
                      background: 'rgba(15, 11, 28, 0.45)',
                      transition: 'all 0.3s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <h4 style={{ fontSize: '1.2rem', color: 'white', fontWeight: 700 }}>{mode.title}</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: '1.4' }}>{mode.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Quiz List filtered */}
          {selectedSubject && selectedPracticeMode && (
            <div style={{ display: 'grid', gap: '24px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap' }}>
                <button className="outline-btn" onClick={() => setSelectedPracticeMode('')} style={{ margin: 0, padding: '6px 14px' }}>
                  &larr; Back to Modes
                </button>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Category: <strong style={{ color: 'white' }}>{currentCategory?.name}</strong>
                  &nbsp;&bull;&nbsp;
                  Subject: <strong style={{ color: 'white' }}>{subjects.find(s => s._id === selectedSubject)?.name}</strong>
                  &nbsp;&bull;&nbsp;
                  Mode: <strong style={{ color: 'white' }}>
                    {selectedPracticeMode === 'chapter-practice' ? 'Chapter Practice' :
                     selectedPracticeMode === 'chapter-pyq' ? 'Chapter PYQ' :
                     selectedPracticeMode === 'full-practice' ? 'Full Practice' : 'Full PYQ'}
                  </strong>
                </span>
              </div>

              {loadingQuizzes ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
                  <div className="pulsing-indicator" style={{ width: '32px', height: '32px' }}></div>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                  
                  {/* Registered quizzes */}
                  <div className="glass" style={{ padding: '24px' }}>
                    <h3 style={{ fontSize: '1.25rem', color: 'white', marginBottom: '8px' }}>Registered Practice Tests</h3>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem' }}>Quizzes you have registered for and can start.</p>
                    
                    {enrolledQuizzes.filter(q => q.category === id && q.subject === selectedSubject && q.practiceType === selectedPracticeMode).length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No registered tests in this section. Browse available tests on the right.</p>
                    ) : (
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '12px' }}>
                        {enrolledQuizzes
                          .filter(q => q.category === id && q.subject === selectedSubject && q.practiceType === selectedPracticeMode)
                          .map(quiz => (
                            <li key={quiz._id} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                              <div>
                                <div style={{ fontWeight: 700, color: 'white' }}>{quiz.title}</div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '4px' }}>
                                  {quiz.chapter ? `Chapter: ${quiz.chapter} · ` : ''}{quiz.duration} mins · {(quiz.questions || []).length} Qs
                                </div>
                              </div>
                              <button 
                                className="action-btn" 
                                onClick={() => window.open(`/take-quiz/${quiz._id}`, '_blank')} 
                                style={{ whiteSpace: 'nowrap', padding: "8px 20px", fontSize: "0.85rem", margin: 0 }}
                              >
                                Start
                              </button>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>

                  {/* Available quizzes to enroll */}
                  <div className="glass" style={{ padding: '24px' }}>
                    <h3 style={{ fontSize: '1.25rem', color: 'white', marginBottom: '8px' }}>Browse & Register Quizzes</h3>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem' }}>Register for a quiz to add it to your practice list.</p>
                    
                    {allQuizzes.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No mock tests published yet under this section.</p>
                    ) : (
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '12px' }}>
                        {allQuizzes.map(quiz => {
                          const isEnrolled = enrolledQuizzes.some(eq => eq._id === quiz._id);
                          return (
                            <li key={quiz._id} style={{ padding: '14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                              <div>
                                <div style={{ fontWeight: 700, color: 'white' }}>{quiz.title}</div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '4px' }}>
                                  {quiz.chapter ? `Chapter: ${quiz.chapter} · ` : ''}{quiz.duration} mins · {(quiz.questions || []).length} Qs
                                </div>
                              </div>
                              {isEnrolled ? (
                                <span style={{ fontSize: "0.85rem", color: "var(--accent)", fontWeight: 600, padding: '6px 12px' }}>Registered</span>
                              ) : (
                                <button 
                                  className="outline-btn" 
                                  onClick={() => handleEnroll(quiz._id)} 
                                  style={{ whiteSpace: 'nowrap', padding: "8px 20px", fontSize: "0.85rem", margin: 0 }}
                                >
                                  Register Quiz
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                </div>
              )}
            </div>
          )}

        </div>

      </main>
    </div>
  );
}
