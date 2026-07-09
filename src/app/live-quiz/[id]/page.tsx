"use client";
import React, { useState, useEffect, useRef, use } from "react";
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
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  Activity,
  Play
} from "lucide-react";

import { getBackendUrl } from "../../../lib/config";

const backendUrl = getBackendUrl();

interface Question {
  _id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  subtopic: string;
  expectedTime: number;
}

interface Quiz {
  _id: string;
  title: string;
  topic: string;
  duration: number;
  marks: number;
  negativeMarks: number;
  questions: Question[];
}

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  email: string;
  score: number;
  accuracy: number;
  time: string;
  rawTime: number;
  status: 'solving' | 'submitted';
}

export default function LiveQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string } | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  
  // WebSocket and Live Leaderboard State
  const [socketConnected, setSocketConnected] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  
  // Student Quiz State
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSeconds, setQuizSeconds] = useState(0);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationProgress, setEvaluationProgress] = useState("");
  const [copiedLinkType, setCopiedLinkType] = useState<'direct' | 'wifi' | null>(null);
  const [serverIp, setServerIp] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [showPalette, setShowPalette] = useState(true);
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [guestName, setGuestName] = useState("");

  // Fetch Server LAN IP for inviting students
  useEffect(() => {
    const fetchServerIp = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/v1/server-ip`);
        const result = await response.json();
        if (response.ok && result.success) {
          setServerIp(result.ip);
        }
      } catch (err) {
        console.error("Failed to fetch server LAN IP", err);
      }
    };
    fetchServerIp();
  }, []);

  // Load User and Quiz data
  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (token) {
      const storedUser = window.localStorage.getItem('aq_user');
      if (storedUser) {
        setCurrentUser(JSON.parse(storedUser));
      }
    }

    const fetchQuiz = async () => {
      try {
        const headers: Record<string, string> = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        const response = await fetch(`${backendUrl}/api/v1/quizzes/${id}`, {
          headers
        });
        const result = await response.json();
        if (response.ok && result.success) {
          setQuiz(result.data);
        } else {
          setErrorMsg(result.message || "Failed to load quiz details.");
        }
      } catch (err) {
        console.error("Error loading quiz", err);
        setErrorMsg("Failed to load quiz due to network error.");
      } finally {
        setLoading(false);
      }
    };

    fetchQuiz();
  }, [id]);

  // Establish WebSocket Connection
  useEffect(() => {
    if (!currentUser || !quiz) return;

    // Convert http:// to ws:// and https:// to wss://
    const wsUrl = backendUrl.replace(/^http/, 'ws');
    console.log(`Connecting to WebSocket at: ${wsUrl}`);
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connection established");
      setSocketConnected(true);
      
      // Join Room
      ws.send(JSON.stringify({
        type: 'JOIN_QUIZ',
        quizId: id,
        user: currentUser
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'LEADERBOARD_UPDATE') {
          setLeaderboard(data.leaderboard || []);
        }
      } catch (err) {
        console.error("Error parsing WebSocket message", err);
      }
    };

    ws.onclose = () => {
      console.log("WebSocket connection closed");
      setSocketConnected(false);
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      setSocketConnected(false);
    };

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [currentUser, quiz, id]);

  // Student Timer ticking
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (quizStarted && !isEvaluating) {
      interval = setInterval(() => {
        setQuizSeconds(prev => {
          const nextSeconds = prev + 1;
          
          // Send progress update to WebSocket server
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && currentUser && quiz) {
            const progress = calculateCurrentProgress(selectedAnswers);
            wsRef.current.send(JSON.stringify({
              type: 'UPDATE_PROGRESS',
              quizId: id,
              userId: currentUser.id,
              score: progress.score,
              accuracy: progress.accuracy,
              totalTimeSpent: nextSeconds,
              status: 'solving'
            }));
          }
          
          return nextSeconds;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [quizStarted, isEvaluating, selectedAnswers, currentUser, quiz, id]);

  // Calculate current score & accuracy based on selected answers
  const calculateCurrentProgress = (answers: Record<string, number>) => {
    let score = 0;
    let correctCount = 0;
    let attemptedCount = 0;
    const questionsList = quiz?.questions || [];

    questionsList.forEach((q) => {
      const qId = q._id;
      const selected = answers[qId];
      if (selected !== undefined && selected !== -1) {
        attemptedCount++;
        if (selected === q.correctAnswer) {
          score += quiz?.marks || 4;
          correctCount++;
        } else {
          score -= quiz?.negativeMarks || 1;
        }
      }
    });

    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    return { score, correctCount, accuracy };
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setSelectedAnswers(prev => {
      const updated = { ...prev, [questionId]: optionIndex };
      
      // Push progress update immediately on option selection
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && currentUser && quiz) {
        const progress = calculateCurrentProgress(updated);
        wsRef.current.send(JSON.stringify({
          type: 'UPDATE_PROGRESS',
          quizId: id,
          userId: currentUser.id,
          score: progress.score,
          accuracy: progress.accuracy,
          totalTimeSpent: quizSeconds,
          status: 'solving'
        }));
      }
      
      return updated;
    });
  };

  const handleSubmitQuiz = async () => {
    setIsEvaluating(true);
    const stages = [
      "Submitting quiz answers...",
      "Analyzing performance metrics...",
      "Syncing score and time spent...",
      "Finished!"
    ];

    let stageIdx = 0;
    const progressInterval = setInterval(async () => {
      if (stageIdx < stages.length) {
        setEvaluationProgress(stages[stageIdx]);
        stageIdx++;
      } else {
        clearInterval(progressInterval);
        setIsEvaluating(false);
        setShowResults(true);

        const progress = calculateCurrentProgress(selectedAnswers);
        const token = window.localStorage.getItem('aq_token');
        
        // Push final results to backend HTTP for registered users
        if (token && currentUser && !currentUser.id.startsWith('guest_')) {
          try {
            const responses = Object.entries(selectedAnswers).map(([questionId, selectedOption]) => ({
              questionId,
              selectedOption,
              timeSpent: Math.round(quizSeconds / (quiz?.questions?.length || 1)) // average estimate
            }));

            await fetch(`${backendUrl}/api/v1/quizzes/${id}/submit`, {
              method: 'POST',
              headers: { 
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json' 
              },
              body: JSON.stringify({
                responses,
                totalTimeSpent: quizSeconds
              })
            });
          } catch (e) {
            console.error("Failed to persist submit to DB", e);
          }
        }

        // Notify WebSocket that this student has submitted
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && currentUser) {
          wsRef.current.send(JSON.stringify({
            type: 'UPDATE_PROGRESS',
            quizId: id,
            userId: currentUser.id,
            score: progress.score,
            accuracy: progress.accuracy,
            totalTimeSpent: quizSeconds,
            status: 'submitted'
          }));
        }
      }
    }, 800);
  };

  // Copy shareable student link
  const copyShareLink = (url: string, type: 'direct' | 'wifi') => {
    navigator.clipboard.writeText(url);
    setCopiedLinkType(type);
    setTimeout(() => setCopiedLinkType(null), 2000);
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", background: "#06040a", color: "white" }}>
        <div style={{ textAlign: "center" }}>
          <div className="pulsing-indicator" style={{ width: "50px", height: "50px", margin: "0 auto 20px auto" }}></div>
          <p style={{ color: "var(--text-secondary)", fontFamily: "monospace" }}>LOADING QUIZ ARENA...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !quiz) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", background: "#06040a", color: "white", padding: "20px" }}>
        <div className="glass" style={{ padding: "40px", maxWidth: "500px", textAlign: "center", border: "1px solid rgba(239, 68, 68, 0.2)" }}>
          <ShieldAlert size={48} color="#ef4444" style={{ margin: "0 auto 16px auto" }} />
          <h3>Quiz Connection Failed</h3>
          <p style={{ color: "var(--text-secondary)", margin: "12px 0 24px 0" }}>{errorMsg || "Unable to locate this live quiz room."}</p>
          <button className="outline-btn" onClick={() => router.push('/')}>Return Dashboard</button>
        </div>
      </div>
    );
  }

  const isTeacher = currentUser?.role === 'Teacher' || currentUser?.role === 'Admin';

  return (
    <div style={{
      minHeight: "100vh",
      background: "#06040a",
      color: "#f8fafc",
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      padding: "20px"
    }}>
      {/* Background glow highlights */}
      <div style={{
        position: 'fixed',
        width: '600px',
        height: '600px',
        borderRadius: '50%',
        filter: 'blur(120px)',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.08,
        background: isTeacher 
          ? 'radial-gradient(circle, var(--secondary) 0%, transparent 70%)' 
          : 'radial-gradient(circle, var(--primary) 0%, transparent 70%)',
        top: '-10%',
        left: '-10%'
      }}></div>

      <div style={{ maxWidth: "1400px", margin: "0 auto", position: "relative", zIndex: 1 }}>
        {/* Header navigation bar */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "16px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", marginBottom: "4px" }}>
              <Activity size={16} color={socketConnected ? "#10b981" : "#ef4444"} className={socketConnected ? "pulsing-indicator" : ""} />
              <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>
                {socketConnected ? "Live Connection Secure" : "Connecting Live..."}
              </span>
            </div>
            <h1 style={{
              fontSize: "1.8rem",
              fontWeight: 800,
              fontFamily: "'Outfit', sans-serif",
              background: "linear-gradient(135deg, #ffffff 10%, #c084fc 90%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>{quiz.title}</h1>
          </div>
          
          <button 
            onClick={() => router.push(isTeacher ? '/created-quizzes' : '/')} 
            className="outline-btn"
            style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 16px" }}
          >
            <ArrowLeft size={16} />
            <span>Leave Lobby</span>
          </button>
        </header>

        {isTeacher ? (
          /* ================= TEACHER CONTROL SCREEN ================= */
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "24px", alignItems: "start" }}>
            
            {/* Left Box: Controls & Links */}
            <div style={{ display: "grid", gap: "20px" }}>
              {/* Share link card */}
              <div className="glass" style={{ padding: "24px", borderLeft: "4px solid var(--secondary)" }}>
                <h3 style={{ fontSize: "1.2rem", color: "white", marginBottom: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Users size={18} color="var(--secondary)" />
                  Invite Students
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "16px" }}>
                  Share this live arena link with your students. Anyone with this link can log in and compete.
                </p>
                
                <div style={{ display: "grid", gap: "12px" }}>
                  {/* Direct Link */}
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "4px", fontWeight: 600 }}>
                      Direct Link (for this machine)
                    </div>
                    <div style={{ display: "flex", background: "rgba(0,0,0,0.3)", padding: "8px 10px", borderRadius: "8px", border: "1px solid var(--border-color)", alignItems: "center", gap: "10px" }}>
                      <span style={{
                        fontSize: "0.75rem",
                        fontFamily: "monospace",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flex: 1,
                        color: "var(--text-secondary)"
                      }}>
                        {typeof window !== "undefined" ? `${window.location.origin}/live-quiz/${quiz._id}` : ""}
                      </span>
                      
                      <button 
                        onClick={() => copyShareLink(typeof window !== "undefined" ? `${window.location.origin}/live-quiz/${quiz._id}` : "", 'direct')}
                        style={{
                          background: "rgba(255, 255, 255, 0.05)",
                          border: "1px solid var(--border-color)",
                          padding: "6px",
                          borderRadius: "6px",
                          color: "white",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center"
                        }}
                      >
                        {copiedLinkType === 'direct' ? <Check size={14} color="var(--accent)" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* LAN / Wi-Fi Link */}
                  {serverIp && serverIp !== 'localhost' && (
                    <div>
                      <div style={{ fontSize: "0.75rem", color: "var(--secondary)", marginBottom: "4px", fontWeight: 600 }}>
                        Local Wi-Fi Network Link (for devices on the same Wi-Fi)
                      </div>
                      <div style={{ display: "flex", background: "rgba(6, 182, 212, 0.05)", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(6, 182, 212, 0.2)", alignItems: "center", gap: "10px" }}>
                        <span style={{
                          fontSize: "0.75rem",
                          fontFamily: "monospace",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          flex: 1,
                          color: "var(--secondary)"
                        }}>
                          {`http://${serverIp}:${typeof window !== "undefined" ? window.location.port || "3000" : "3000"}/live-quiz/${quiz._id}`}
                        </span>
                        
                        <button 
                          onClick={() => copyShareLink(`http://${serverIp}:${typeof window !== "undefined" ? window.location.port || "3000" : "3000"}/live-quiz/${quiz._id}`, 'wifi')}
                          style={{
                            background: "rgba(6, 182, 212, 0.1)",
                            border: "1px solid rgba(6, 182, 212, 0.3)",
                            padding: "6px",
                            borderRadius: "6px",
                            color: "var(--secondary)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center"
                          }}
                        >
                          {copiedLinkType === 'wifi' ? <Check size={14} color="var(--secondary)" /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Public Tunnel Guidance */}
                  <div style={{ 
                    marginTop: "8px", 
                    padding: "10px", 
                    background: "rgba(255,255,255,0.01)", 
                    border: "1px solid rgba(255,255,255,0.04)", 
                    borderRadius: "8px",
                    fontSize: "0.75rem",
                    color: "var(--text-secondary)"
                  }}>
                    <span style={{ color: "white", fontWeight: 600, display: "block", marginBottom: "4px" }}>🌐 To Join From Anywhere (Internet):</span>
                    If students are not on your Wi-Fi network, expose your local port {typeof window !== "undefined" ? window.location.port || "3000" : "3000"} using a tool like <code style={{ color: "var(--secondary)", background: "rgba(0,0,0,0.2)", padding: "1px 4px", borderRadius: "4px" }}>ngrok</code>:
                    <div style={{ fontFamily: "monospace", marginTop: "4px", background: "black", padding: "4px 8px", borderRadius: "4px", color: "#38bdf8" }}>
                      ngrok http {typeof window !== "undefined" ? window.location.port || "3000" : "3000"}
                    </div>
                  </div>
                </div>

                {copiedLinkType && (
                  <div style={{ marginTop: "12px", textAlign: "center" }}>
                    <span style={{ fontSize: "0.8rem", color: "var(--accent)", fontWeight: 600 }}>
                      {copiedLinkType === 'direct' ? "Direct Link Copied!" : "Wi-Fi Join Link Copied!"}
                    </span>
                  </div>
                )}
              </div>

              {/* Quiz details card */}
              <div className="glass" style={{ padding: "24px" }}>
                <h3 style={{ fontSize: "1.1rem", color: "white", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <BookOpen size={16} color="var(--primary)" />
                  Quiz Configuration
                </h3>
                <div style={{ display: "grid", gap: "10px", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Topic:</span>
                    <strong style={{ color: "white" }}>{quiz.topic}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Total Questions:</span>
                    <strong style={{ color: "white" }}>{quiz.questions?.length || 0}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Duration:</span>
                    <strong style={{ color: "white" }}>{quiz.duration} mins</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Positive Marks:</span>
                    <strong style={{ color: "var(--accent)" }}>+{quiz.marks || 4}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Negative Marks:</span>
                    <strong style={{ color: "var(--danger)" }}>-{quiz.negativeMarks || 1}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Box: Live Leaderboard */}
            <div className="glass" style={{ padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "12px", marginBottom: "16px" }}>
                <h3 style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: "10px", color: "white" }}>
                  <Trophy size={20} color="#fbbf24" />
                  Live Ranked Leaderboard
                </h3>
                <span className="logo-badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--accent)", border: "1px solid rgba(16, 185, 129, 0.3)" }}>
                  {leaderboard.length} Solver{leaderboard.length !== 1 ? 's' : ''} Online
                </span>
              </div>

              {leaderboard.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-muted)" }}>
                  <Users size={32} style={{ opacity: 0.5, marginBottom: "12px" }} />
                  <p>Waiting for students to join this live session...</p>
                  <p style={{ fontSize: "0.8rem", marginTop: "4px" }}>Provide them with the share link above to invite them.</p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {leaderboard.map((entry, idx) => {
                    const isTop3 = entry.rank <= 3;
                    const badgeColor = entry.rank === 1 ? '#fbbf24' : entry.rank === 2 ? '#cbd5e1' : entry.rank === 3 ? '#b45309' : 'transparent';
                    
                    return (
                      <div 
                        key={entry.userId} 
                        className="glass" 
                        style={{ 
                          padding: "16px 20px", 
                          display: "flex", 
                          alignItems: "center", 
                          justifyContent: "space-between",
                          borderLeft: isTop3 ? `4px solid ${badgeColor}` : '1px solid var(--border-color)',
                          background: isTop3 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.15)'
                        }}
                      >
                        {/* Left: Rank and name */}
                        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                          <div style={{
                            width: "32px",
                            height: "32px",
                            borderRadius: "50%",
                            background: isTop3 ? badgeColor : "rgba(255,255,255,0.05)",
                            color: isTop3 && entry.rank === 1 ? "#06040a" : "white",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: "bold"
                          }}>
                            {entry.rank}
                          </div>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <h4 style={{ color: "white", fontWeight: 600 }}>{entry.name}</h4>
                              <span style={{
                                fontSize: "0.65rem",
                                padding: "2px 6px",
                                borderRadius: "4px",
                                background: entry.status === 'submitted' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(6, 182, 212, 0.15)',
                                color: entry.status === 'submitted' ? 'var(--accent)' : 'var(--secondary)',
                                fontWeight: 700
                              }}>
                                {entry.status.toUpperCase()}
                              </span>
                            </div>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{entry.email}</span>
                          </div>
                        </div>

                        {/* Right: Scores & Time */}
                        <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
                          <div style={{ textAlign: "center" }}>
                            <div style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Score</div>
                            <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--accent)" }}>
                              {entry.score} <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>/ {quiz.questions.length * quiz.marks}</span>
                            </div>
                          </div>
                          
                          <div style={{ textAlign: "center" }}>
                            <div style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Accuracy</div>
                            <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--secondary)" }}>{entry.accuracy}%</div>
                          </div>
                          
                          <div style={{ textAlign: "center" }}>
                            <div style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase" }}>Time Spent</div>
                            <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "white" }}>{entry.time}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        ) : !currentUser ? (
          /* ================= GUEST NAME ENTRY SCREEN ================= */
          <div className="glass" style={{ padding: "40px", textAlign: "center", maxWidth: "500px", margin: "40px auto", border: "1px solid rgba(168, 85, 247, 0.2)", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
            <div style={{
              width: "64px",
              height: "64px",
              borderRadius: "50%",
              background: "rgba(168, 85, 247, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--primary)",
              margin: "0 auto",
              boxShadow: "0 0 20px var(--primary-glow)"
            }}>
              <Users size={32} />
            </div>
            
            <span className="logo-badge" style={{ fontSize: "0.75rem", padding: "4px 10px", borderRadius: "10px", background: "rgba(168, 85, 247, 0.15)", color: "var(--primary)" }}>
              GUEST ACCESS
            </span>
            
            <h2 style={{ fontSize: "1.8rem", color: "white", fontWeight: 800 }}>Join Live Quiz</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: "1.5" }}>
              Enter your name to join the live session lobby and compete on the real-time leaderboard!
            </p>

            <form onSubmit={(e) => {
              e.preventDefault();
              if (!guestName.trim()) return;
              const guestUser = {
                id: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: guestName.trim(),
                email: 'guest@aquiz.edu',
                role: 'Student'
              };
              setCurrentUser(guestUser);
            }} style={{ display: "grid", gap: "16px", width: "100%" }}>
              <input 
                required
                value={guestName}
                onChange={e => setGuestName(e.target.value)}
                placeholder="Enter your name"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "white",
                  borderRadius: "8px",
                  padding: "12px",
                  fontSize: "1rem",
                  outline: "none",
                  textAlign: "center"
                }}
              />
              <button 
                type="submit"
                className="action-btn"
                style={{
                  background: "linear-gradient(135deg, var(--primary), var(--secondary))",
                  padding: "12px",
                  fontSize: "1rem",
                  fontWeight: 700,
                  width: "100%"
                }}
              >
                Join Live Lobby
              </button>
            </form>
          </div>
        ) : (
          /* ================= STUDENT ARENA SCREEN ================= */
          <div style={{ display: "grid", gridTemplateColumns: (quizStarted || showResults) ? "2.5fr 1fr" : "1fr", gap: "24px", alignItems: "start" }}>
            
            {/* Left Block: Question flow / Lobby */}
            <div>
              {isEvaluating ? (
                <div className="glass" style={{ padding: "60px 40px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px" }}>
                  <div className="pulsing-indicator" style={{ width: "50px", height: "50px" }}></div>
                  <h2 style={{ fontSize: "1.75rem", color: "white" }}>Evaluating Quiz Submission...</h2>
                  <div style={{ padding: "16px 24px", background: "rgba(0,0,0,0.3)", color: "var(--secondary)", fontFamily: "monospace", fontSize: "0.9rem", border: "1px solid var(--border-color)", borderRadius: "10px", width: "100%", maxWidth: "500px" }}>
                    {evaluationProgress || "Analyzing answers..."}
                  </div>
                </div>
              ) : showResults ? (
                <div style={{ display: "grid", gap: "24px" }}>
                  {/* Results Header Summary */}
                  <div className="glass" style={{ padding: "30px", borderLeft: "4px solid var(--accent)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px", marginBottom: "20px" }}>
                      <div>
                        <span className="logo-badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--accent)" }}>COMPETITION COMPLETED</span>
                        <h2 style={{ fontSize: "1.8rem", color: "white", marginTop: "8px" }}>Your Performance Analysis</h2>
                      </div>
                      <button className="action-btn" onClick={() => router.push('/')}>Return to Dashboard</button>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "16px" }}>
                      <div className="glass" style={{ padding: "16px", textAlign: "center", background: "rgba(255,255,255,0.01)" }}>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Score Obtained</span>
                        <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent)", marginTop: "4px" }}>
                          {calculateCurrentProgress(selectedAnswers).score} <span style={{ fontSize: "1rem", color: "var(--text-muted)" }}>/ {quiz.questions.length * quiz.marks}</span>
                        </div>
                      </div>

                      <div className="glass" style={{ padding: "16px", textAlign: "center", background: "rgba(255,255,255,0.01)" }}>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Accuracy</span>
                        <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary)", marginTop: "4px" }}>
                          {calculateCurrentProgress(selectedAnswers).accuracy}%
                        </div>
                      </div>

                      <div className="glass" style={{ padding: "16px", textAlign: "center", background: "rgba(255,255,255,0.01)" }}>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Time Spent</span>
                        <div style={{ fontSize: "2rem", fontWeight: 800, color: "white", marginTop: "4px" }}>
                          {Math.floor(quizSeconds / 60)}m {quizSeconds % 60}s
                        </div>
                      </div>
                    </div>
                  </div>

                  <style dangerouslySetInnerHTML={{ __html: `
                    @keyframes slideIn {
                      from { opacity: 0; transform: translateY(15px); }
                      to { opacity: 1; transform: translateY(0); }
                    }
                    @keyframes pulseGreen {
                      0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
                      70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
                      100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
                    }
                    @keyframes pulseRed {
                      0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
                      70% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
                      100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
                    }
                    .reveal-correct {
                      border-color: #10b981 !important;
                      background: rgba(16, 185, 129, 0.08) !important;
                      animation: pulseGreen 2.5s infinite;
                      transition: all 0.5s ease;
                    }
                    .reveal-incorrect {
                      border-color: #ef4444 !important;
                      background: rgba(239, 68, 68, 0.08) !important;
                      animation: pulseRed 2.5s infinite;
                      transition: all 0.5s ease;
                    }
                  `}} />

                  {/* Scrollable list of questions to review */}
                  <div style={{ display: "grid", gap: "20px" }}>
                    <h3 style={{ fontSize: "1.3rem", color: "white", marginTop: "10px" }}>Detailed Solutions & Explanations</h3>
                    {quiz.questions.map((q, qIndex) => {
                      const selectedOpt = selectedAnswers[q._id];
                      const isCorrect = selectedOpt === q.correctAnswer;
                      const hasAttempted = selectedOpt !== undefined && selectedOpt !== -1;

                      return (
                        <div 
                          key={q._id} 
                          className="glass" 
                          style={{ 
                            padding: "24px", 
                            animation: "slideIn 0.4s ease forwards",
                            animationDelay: `${qIndex * 0.1}s`,
                            opacity: 0,
                            borderLeft: hasAttempted ? (isCorrect ? "4px solid #10b981" : "4px solid #ef4444") : "4px solid #64748b"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
                            <span style={{ fontSize: "0.85rem", color: "var(--primary)", fontWeight: 700 }}>Question {qIndex + 1}</span>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              {hasAttempted ? (
                                isCorrect ? (
                                  <span style={{ color: "#10b981", fontSize: "0.85rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                                    <CheckCircle2 size={16} /> Correct (+{quiz.marks})
                                  </span>
                                ) : (
                                  <span style={{ color: "#ef4444", fontSize: "0.85rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                                    <XCircle size={16} /> Incorrect (-{quiz.negativeMarks})
                                  </span>
                                )
                              ) : (
                                <span style={{ color: "#64748b", fontSize: "0.85rem", fontWeight: 700 }}>Unattempted</span>
                              )}
                            </div>
                          </div>

                          <h4 style={{ fontSize: "1.1rem", color: "white", marginBottom: "20px", lineHeight: "1.6" }}>{q.text}</h4>

                          <div style={{ display: "grid", gap: "12px" }}>
                            {q.options.map((option, optIdx) => {
                              const isThisCorrect = optIdx === q.correctAnswer;
                              const isThisSelected = optIdx === selectedOpt;
                              
                              let className = "option-card";
                              if (isThisCorrect) {
                                className += " reveal-correct";
                              } else if (isThisSelected && !isCorrect) {
                                className += " reveal-incorrect";
                              }

                              return (
                                <div key={optIdx} className={className} style={{ cursor: "default" }}>
                                  <span className="option-letter" style={{
                                    background: isThisCorrect ? "#10b981" : (isThisSelected ? "#ef4444" : "rgba(255,255,255,0.05)"),
                                    borderColor: isThisCorrect ? "#10b981" : (isThisSelected ? "#ef4444" : "rgba(255,255,255,0.1)"),
                                    color: (isThisCorrect || isThisSelected) ? "white" : "var(--text-primary)"
                                  }}>
                                    {["A", "B", "C", "D"][optIdx]}
                                  </span>
                                  <span>{option}</span>
                                </div>
                              );
                            })}
                          </div>

                          <div style={{ 
                            marginTop: "20px", 
                            padding: "16px", 
                            background: "rgba(255,255,255,0.01)", 
                            border: "1px solid rgba(255,255,255,0.04)", 
                            borderRadius: "10px" 
                          }}>
                            <strong style={{ fontSize: "0.9rem", color: "white", display: "block", marginBottom: "6px" }}>Explanation:</strong>
                            <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.5" }}>{q.explanation}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : !quizStarted ? (
                // Arena Lobby Join View
                <div className="glass" style={{ padding: "40px", textAlign: "center", maxWidth: "600px", margin: "40px auto" }}>
                  <div style={{
                    width: "64px",
                    height: "64px",
                    borderRadius: "50%",
                    background: "rgba(168, 85, 247, 0.1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--primary)",
                    margin: "0 auto 20px auto",
                    boxShadow: "0 0 20px var(--primary-glow)"
                  }}>
                    <Play size={32} />
                  </div>
                  
                  <span className="logo-badge" style={{ fontSize: "0.75rem", padding: "4px 10px", borderRadius: "10px", marginBottom: "12px", background: "rgba(168, 85, 247, 0.15)" }}>
                    LIVE ARENA LOBBY
                  </span>
                  
                  <h2 style={{ fontSize: "1.8rem", color: "white", marginBottom: "10px" }}>Enter Live Competition</h2>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: "1.5", marginBottom: "24px" }}>
                    You will solve <strong>{quiz.questions?.length || 0} questions</strong> on <strong>{quiz.topic}</strong>. 
                    Your rank will update in real time based on your score and elapsed time. Correct answers solved in the minimum time rank highest!
                  </p>

                  <button 
                    onClick={() => {
                      setQuizStarted(true);
                      setShowResults(false);
                      setQuizSeconds(0);
                      setSelectedAnswers({});
                      setCurrentQuestionIndex(0);
                    }} 
                    className="action-btn"
                    style={{
                      background: "linear-gradient(135deg, var(--primary), var(--secondary))",
                      padding: "12px 28px",
                      fontSize: "1.05rem",
                      fontWeight: 700,
                      width: "100%"
                    }}
                  >
                    Start Competition Arena
                  </button>
                </div>
              ) : (
                // Active Quiz Arena Question Card
                <div style={{ display: "grid", gap: "20px" }}>
                  <div className="glass" style={{ padding: "24px" }}>
                    
                    {/* Progress Info Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "12px", marginBottom: "20px" }}>
                      <div>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>
                          Question {currentQuestionIndex + 1} of {quiz.questions.length}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                          <span className="logo-badge" style={{ background: "rgba(6, 182, 212, 0.15)", color: "var(--secondary)" }}>
                            {quiz.questions[currentQuestionIndex]?.difficulty || "Medium"}
                          </span>
                          <strong style={{ fontSize: "0.95rem" }}>
                            {quiz.topic} &bull; {quiz.questions[currentQuestionIndex]?.subtopic || "General"}
                          </strong>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={{ background: "rgba(0,0,0,0.3)", padding: "8px 14px", borderRadius: "8px", border: "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: "8px" }}>
                          <Clock size={16} color="var(--primary)" />
                          <span style={{ fontFamily: "monospace", fontSize: "0.95rem", fontWeight: 700 }}>
                            {Math.floor(quizSeconds / 60)}:{(quizSeconds % 60).toString().padStart(2, "0")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Question Text */}
                    <h3 style={{ fontSize: "1.2rem", lineHeight: "1.6", fontWeight: 500, color: "white", marginBottom: "24px" }}>
                      {quiz.questions[currentQuestionIndex]?.text}
                    </h3>

                    {/* Options Stack */}
                    <div style={{ display: "grid", gap: "12px" }}>
                      {(quiz.questions[currentQuestionIndex]?.options || []).map((option, idx) => {
                        const qId = quiz.questions[currentQuestionIndex]?._id;
                        const isSelected = selectedAnswers[qId] === idx;

                        return (
                          <button 
                            key={idx}
                            className={`option-card ${isSelected ? "selected" : ""}`}
                            onClick={() => handleSelectOption(qId, idx)}
                            style={{ margin: 0 }}
                          >
                            <span className="option-letter">{["A", "B", "C", "D"][idx]}</span>
                            <span>{option}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Navigation Buttons */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "24px", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "20px", gap: "10px", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", gap: "10px" }}>
                        <button 
                          className="outline-btn"
                          disabled={currentQuestionIndex === 0}
                          onClick={() => setCurrentQuestionIndex(currentQuestionIndex - 1)}
                        >
                          Previous
                        </button>

                        <button 
                          type="button"
                          className="outline-btn"
                          onClick={() => {
                            const q = quiz.questions[currentQuestionIndex];
                            const qId = q._id;
                            setMarkedForReview(prev => ({
                              ...prev,
                              [qId]: !prev[qId]
                            }));
                          }}
                          style={{
                            borderColor: markedForReview[quiz.questions[currentQuestionIndex]?._id] ? "#3b82f6" : "rgba(255,255,255,0.15)",
                            color: markedForReview[quiz.questions[currentQuestionIndex]?._id] ? "#60a5fa" : "white",
                            background: markedForReview[quiz.questions[currentQuestionIndex]?._id] ? "rgba(59, 130, 246, 0.15)" : "transparent"
                          }}
                        >
                          {markedForReview[quiz.questions[currentQuestionIndex]?._id] ? "★ Marked" : "☆ Mark for Later"}
                        </button>
                      </div>

                      <button 
                        className="action-btn" 
                        style={{ background: "linear-gradient(135deg, var(--accent), #059669)" }}
                        onClick={handleSubmitQuiz}
                      >
                        Submit Test Arena
                      </button>

                      <button 
                        className="outline-btn"
                        disabled={currentQuestionIndex === quiz.questions.length - 1}
                        onClick={() => setCurrentQuestionIndex(currentQuestionIndex + 1)}
                      >
                        Next
                      </button>
                    </div>

                  </div>
                </div>
              )}
            </div>

            {/* Right Block: Live Sidebar Leaderboard & Question Navigation Palette */}
            {(quizStarted || showResults) && (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                
                {/* Toggle Palette Button */}
                {quizStarted && !showResults && (
                  <button 
                    onClick={() => setShowPalette(!showPalette)}
                    className="outline-btn"
                    style={{ width: "100%", padding: "10px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "0.85rem", fontWeight: 700 }}
                  >
                    <span>{showPalette ? "Hide Question Palette" : "Show Question Palette"}</span>
                  </button>
                )}

                {/* Question Navigation Palette */}
                {quizStarted && !showResults && showPalette && (
                  <div className="glass" style={{ padding: "20px" }}>
                    <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "8px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "10px", marginBottom: "16px", color: "white" }}>
                      <Users size={16} color="var(--primary)" />
                      <span>Question Palette</span>
                    </h3>
                    
                    {/* Circle Grid */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px", marginBottom: "16px" }}>
                      {quiz.questions.map((q, idx) => {
                        const qId = q._id;
                        const isAttempted = selectedAnswers[qId] !== undefined && selectedAnswers[qId] !== -1;
                        const isMarked = markedForReview[qId];
                        const isCurrent = idx === currentQuestionIndex;

                        // Colors configuration
                        let borderStyle = "1px solid rgba(255,255,255,0.15)";
                        let backgroundStyle = "rgba(255,255,255,0.02)";
                        let colorStyle = "var(--text-secondary)";

                        if (isAttempted && isMarked) {
                          // Attempted AND marked for review (Blue-Green / Teal)
                          borderStyle = "1px solid #06b6d4";
                          backgroundStyle = "linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(16, 185, 129, 0.25) 100%)";
                          colorStyle = "#06b6d4";
                        } else if (isAttempted) {
                          // Attempted only (Green)
                          borderStyle = "1px solid #10b981";
                          backgroundStyle = "rgba(16, 185, 129, 0.15)";
                          colorStyle = "#34d399";
                        } else if (isMarked) {
                          // Marked for review only (Blue)
                          borderStyle = "1px solid #3b82f6";
                          backgroundStyle = "rgba(59, 130, 246, 0.15)";
                          colorStyle = "#60a5fa";
                        }

                        return (
                          <button
                            key={qId}
                            onClick={() => setCurrentQuestionIndex(idx)}
                            style={{
                              width: "100%",
                              padding: "0",
                              aspectRatio: "1/1",
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: "bold",
                              fontSize: "0.85rem",
                              cursor: "pointer",
                              border: isCurrent ? "2px solid var(--accent)" : borderStyle,
                              background: backgroundStyle,
                              color: colorStyle,
                              boxShadow: isCurrent ? "0 0 8px var(--accent)" : "none",
                              transition: "all 0.2s ease"
                            }}
                            title={`Go to Question ${idx + 1}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>

                    {/* Legend */}
                    <div style={{ display: "grid", gap: "6px", fontSize: "0.75rem", color: "var(--text-secondary)", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.15)" }}></div>
                        <span>Unattempted</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "rgba(16, 185, 129, 0.15)", border: "1px solid #10b981" }}></div>
                        <span>Attempted (Answered)</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "rgba(59, 130, 246, 0.15)", border: "1px solid #3b82f6" }}></div>
                        <span>Marked for Later</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(16, 185, 129, 0.25) 100%)", border: "1px solid #06b6d4" }}></div>
                        <span>Attempted & Marked</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Arena Rankings */}
                <div className="glass" style={{ padding: "20px" }}>
                  <h3 style={{ fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "8px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "10px", marginBottom: "12px", color: "white" }}>
                    <Trophy size={16} color="#fbbf24" />
                    Live Arena Rankings
                  </h3>
                  
                  <div style={{ display: "grid", gap: "10px" }}>
                    {leaderboard.map((entry) => {
                      const isMe = entry.userId === currentUser?.id;
                      const badgeColor = entry.rank === 1 ? '#fbbf24' : entry.rank === 2 ? '#cbd5e1' : entry.rank === 3 ? '#b45309' : 'transparent';
                      
                      return (
                        <div 
                          key={entry.userId}
                          style={{
                            padding: "10px 12px",
                            borderRadius: "8px",
                            background: isMe ? "rgba(168, 85, 247, 0.12)" : "rgba(255,255,255,0.02)",
                            border: isMe ? "1px solid var(--primary)" : "1px solid rgba(255,255,255,0.05)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{
                              width: "20px",
                              height: "20px",
                              borderRadius: "50%",
                              background: entry.rank <= 3 ? badgeColor : "rgba(255,255,255,0.05)",
                              color: entry.rank === 1 ? "#06040a" : "white",
                              fontSize: "0.75rem",
                              fontWeight: "bold",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center"
                            }}>
                              {entry.rank}
                            </span>
                            <span style={{ fontSize: "0.85rem", fontWeight: isMe ? 700 : 500, color: isMe ? "white" : "var(--text-secondary)" }}>
                              {entry.name} {isMe ? "(You)" : ""}
                            </span>
                          </div>
                          
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--accent)" }}>{entry.score} pts</span>
                            <span style={{ fontSize: "0.65rem", color: "var(--text-muted)" }}>{entry.time}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            
          </div>
        )}
      </div>
    </div>
  );
}
