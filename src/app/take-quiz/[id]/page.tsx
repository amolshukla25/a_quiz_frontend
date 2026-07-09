"use client";
import React, { useState, useEffect, use, useCallback } from "react";
import { getBackendUrl } from "../../../lib/config";

const backendUrl = getBackendUrl();

interface Question { _id: string; text: string; options: string[]; correctAnswer: number; explanation: string; difficulty: "Easy"|"Medium"|"Hard"; topic: string; subtopic: string; expectedTime: number; }
interface Quiz { _id: string; title: string; topic: string; duration: number; marks: number; negativeMarks: number; questions: Question[]; }
type QStatus = "not-visited"|"answered"|"not-answered"|"review"|"answered-review";

const STATUS_META: Record<QStatus, {label:string; color:string}> = {
  "not-visited":     {label:"Not Visited",       color:"#cbd5e1"},
  "not-answered":    {label:"Not Answered",       color:"#ef4444"},
  "answered":        {label:"Answered",           color:"#22c55e"},
  "review":          {label:"Marked for Review",  color:"#8b5cf6"},
  "answered-review": {label:"Answered & Marked",  color:"#8b5cf6"},
};

export default function TakeQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [quiz, setQuiz] = useState<Quiz|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"pre"|"exam"|"results">("pre");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string,number>>({});
  const [visited, setVisited] = useState<Record<string,boolean>>({});
  const [marked, setMarked] = useState<Record<string,boolean>>({});
  const [seconds, setSeconds] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const t = localStorage.getItem("aq_token");
        const h: Record<string,string> = {}; if (t) h["Authorization"] = `Bearer ${t}`;
        const r = await fetch(`${backendUrl}/api/v1/quizzes/${id}`, {headers:h});
        const d = await r.json();
        if (r.ok && d.success) setQuiz(d.data); else setError(d.message||"Failed to load quiz.");
      } catch { setError("Network error."); }
      finally { setLoading(false); }
    })();
  }, [id]);

  const doSubmit = useCallback(async () => {
    if (submitted || !quiz) return; setSubmitted(true); setPhase("results");
    const t = localStorage.getItem("aq_token"); if (!t) return;
    try {
      const responses = Object.entries(selectedAnswers).map(([qid, sel]) => ({ questionId: qid, selectedOption: sel, timeSpent: Math.round(seconds/(quiz.questions.length||1)) }));
      await fetch(`${backendUrl}/api/v1/quizzes/${id}/submit`, { method:"POST", headers:{Authorization:`Bearer ${t}`,"Content-Type":"application/json"}, body:JSON.stringify({responses, totalTimeSpent:seconds}) });
    } catch(e) { console.error(e); }
  }, [submitted, quiz, selectedAnswers, seconds, id]);

  useEffect(() => {
    if (phase !== "exam" || submitted || !quiz) return;
    const max = quiz.duration * 60;
    const iv = setInterval(() => { setSeconds(p => { if (p+1>=max) { clearInterval(iv); doSubmit(); return max; } return p+1; }); }, 1000);
    return () => clearInterval(iv);
  }, [phase, submitted, quiz, doSubmit]);

  useEffect(() => {
    if (phase !== "exam" || !quiz) return;
    const qId = quiz.questions[currentIndex]?._id;
    if (qId) setVisited(p => ({...p, [qId]:true}));
  }, [currentIndex, phase, quiz]);

  const getStatus = (qId:string):QStatus => {
    const a = selectedAnswers[qId]!==undefined, m = !!marked[qId], v = !!visited[qId];
    if (a&&m) return "answered-review"; if (m) return "review"; if (a) return "answered"; if (v) return "not-answered"; return "not-visited";
  };
  const getCounts = () => {
    if (!quiz) return {answered:0,notAnswered:0,notVisited:0,review:0,answeredReview:0};
    let answered=0,notAnswered=0,notVisited=0,review=0,answeredReview=0;
    quiz.questions.forEach(q => { const s=getStatus(q._id); if(s==="answered")answered++; else if(s==="not-answered")notAnswered++; else if(s==="review")review++; else if(s==="answered-review")answeredReview++; else notVisited++; });
    return {answered,notAnswered,notVisited,review,answeredReview};
  };
  const getProgress = () => {
    if (!quiz) return {score:0,correct:0,attempted:0,accuracy:0,skipped:0};
    let score=0,correct=0,attempted=0;
    quiz.questions.forEach(q => { const s=selectedAnswers[q._id]; if(s!==undefined){attempted++; if(s===q.correctAnswer){score+=(quiz.marks||4);correct++;}else{score-=(quiz.negativeMarks||1);}} });
    return {score,correct,attempted,accuracy:attempted>0?Math.round((correct/attempted)*100):0,skipped:quiz.questions.length-attempted};
  };
  const timeLeft = quiz ? Math.max(0, quiz.duration*60-seconds) : 0;
  const fmt = (t:number) => `${Math.floor(t/60).toString().padStart(2,"0")}:${(t%60).toString().padStart(2,"0")}`;
  const counts = getCounts();
  const prog = getProgress();

  /* ═════ SINGLE RETURN ═════ */
  return (
    <div className="eq-root">
      {/* ══ Global Styles (always present) ══ */}
      <style>{EXAM_CSS}</style>

      {/* ══ Ambient Glows ══ */}
      <div className="eq-glow eq-glow-1" />
      <div className="eq-glow eq-glow-2" />

      {/* ══ LOADING ══ */}
      {loading && (
        <div className="eq-full-center">
          <div className="eq-spinner" />
          <p className="eq-loading-text">LOADING EXAMINATION</p>
          <div className="eq-loading-bar"><div className="eq-loading-bar-fill" /></div>
        </div>
      )}

      {/* ══ ERROR ══ */}
      {!loading && (error || !quiz) && (
        <div className="eq-full-center">
          <div className="eq-error-card">
            <div className="eq-error-icon">!</div>
            <h2>Unable to Load Quiz</h2>
            <p>{error || "Quiz not found."}</p>
            <button className="eq-btn eq-btn-primary" onClick={() => window.close()}>Close Window</button>
          </div>
        </div>
      )}

      {/* ══ PRE-START ══ */}
      {!loading && quiz && phase === "pre" && (
        <div className="eq-full-center">
          <div className="eq-pre-card">
            {/* Header decoration */}
            <div className="eq-pre-header-deco">
              <div className="eq-pre-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
              </div>
              <div className="eq-pre-header-line" />
            </div>

            <span className="eq-pre-badge">EXAMINATION</span>

            <h1 className="eq-pre-title">{quiz.title}</h1>
            <p className="eq-pre-topic">{quiz.topic}</p>

            {/* Stat Cards */}
            <div className="eq-pre-stats">
              <div className="eq-pre-stat">
                <div className="eq-pre-stat-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <div className="eq-pre-stat-val">{quiz.questions.length}</div>
                <div className="eq-pre-stat-label">Questions</div>
              </div>
              <div className="eq-pre-stat">
                <div className="eq-pre-stat-icon clock">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div className="eq-pre-stat-val">{quiz.duration} min</div>
                <div className="eq-pre-stat-label">Duration</div>
              </div>
              <div className="eq-pre-stat">
                <div className="eq-pre-stat-icon correct">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <div className="eq-pre-stat-val" style={{color:"#34d399"}}>+{quiz.marks || 4}</div>
                <div className="eq-pre-stat-label">Correct</div>
              </div>
              <div className="eq-pre-stat">
                <div className="eq-pre-stat-icon wrong">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </div>
                <div className="eq-pre-stat-val" style={{color:"#f87171"}}>-{quiz.negativeMarks || 1}</div>
                <div className="eq-pre-stat-label">Incorrect</div>
              </div>
            </div>

            {/* Rules */}
            <div className="eq-pre-rules">
              <div className="eq-pre-rules-header">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                Exam Guidelines
              </div>
              <div className="eq-pre-rules-grid">
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot green" />
                  Correct answer earns <strong>+{quiz.marks || 4}</strong> marks
                </div>
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot red" />
                  Wrong answer deducts <strong>{quiz.negativeMarks || 1}</strong> mark{(quiz.negativeMarks||1)>1?"s":""}
                </div>
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot gray" />
                  Unanswered questions score <strong>0</strong>
                </div>
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot purple" />
                  Mark questions for review to revisit
                </div>
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot amber" />
                  Timer auto-submits when it reaches zero
                </div>
                <div className="eq-pre-rule">
                  <span className="eq-rule-dot cyan" />
                  Question palette tracks all statuses live
                </div>
              </div>
            </div>

            {/* Start Button */}
            <button className="eq-btn-start" onClick={() => setPhase("exam")}>
              <span className="eq-btn-start-glow" />
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              <span>Begin Examination</span>
            </button>

            {/* Bottom note */}
            <p className="eq-pre-note">By starting you agree to complete within the allotted time. Good luck!</p>
          </div>
        </div>
      )}

      {/* ══ ACTIVE EXAM ══ */}
      {!loading && quiz && phase === "exam" && !submitted && (() => {
        const cq = quiz.questions[currentIndex];
        const cqId = cq._id;
        const cst = getStatus(cqId);
        const isLow = timeLeft < 300;
        const isCrit = timeLeft < 60;
        return (
          <>
            {/* Topbar */}
            <header className="eq-topbar">
              <div className="eq-topbar-left">
                <div className="eq-topbar-brand">
                  <span className="eq-brand-icon">A</span>
                  <span className="eq-brand-text">AQuiz</span>
                </div>
                <div className="eq-topbar-sep" />
                <div>
                  <div className="eq-topbar-title">{quiz.title}</div>
                  <div className="eq-topbar-sub">{quiz.topic}</div>
                </div>
              </div>
              <div className="eq-topbar-right">
                <div className={`eq-timer ${isCrit?"crit":isLow?"warn":""}`}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  {fmt(timeLeft)}
                </div>
                <button className="eq-btn eq-btn-submit" onClick={() => setShowModal(true)}>Submit Exam</button>
              </div>
            </header>

            {/* Submit Modal */}
            {showModal && (
              <div className="eq-modal-bg" onClick={() => setShowModal(false)}>
                <div className="eq-modal" onClick={e => e.stopPropagation()}>
                  <div className="eq-modal-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  </div>
                  <h3>Submit Examination?</h3>
                  <div className="eq-modal-counts">
                    <div className="eq-mc answered"><span>{counts.answered+counts.answeredReview}</span>Answered</div>
                    <div className="eq-mc not-answered"><span>{counts.notAnswered+counts.notVisited}</span>Unanswered</div>
                    <div className="eq-mc review"><span>{counts.review+counts.answeredReview}</span>Marked</div>
                  </div>
                  <p className="eq-modal-warn">Once submitted, you cannot change your answers.</p>
                  <div className="eq-modal-actions">
                    <button className="eq-btn eq-btn-ghost" onClick={() => setShowModal(false)}>Go Back</button>
                    <button className="eq-btn eq-btn-submit" onClick={() => {setShowModal(false); doSubmit();}}>Confirm Submit</button>
                  </div>
                </div>
              </div>
            )}

            {/* Body */}
            <div className="eq-body">
              {/* Left: Question */}
              <main className="eq-main">
                <div className="eq-q-head">
                  <div>
                    <div className="eq-q-num">Question {currentIndex+1} <span>/ {quiz.questions.length}</span></div>
                    <div className="eq-q-tags">
                      <span className={`eq-tag-diff ${cq.difficulty.toLowerCase()}`}>{cq.difficulty}</span>
                      {cq.subtopic && <span className="eq-tag-sub">{cq.subtopic}</span>}
                      <span className={`eq-tag-status ${cst}`}>{STATUS_META[cst].label}</span>
                    </div>
                  </div>
                  <div className="eq-q-marks">
                    <span className="eq-qm-plus">+{quiz.marks||4}</span>
                    <span className="eq-qm-minus">-{quiz.negativeMarks||1}</span>
                  </div>
                </div>

                <div className="eq-q-text">{cq.text}</div>

                <div className="eq-opts">
                  {cq.options.map((opt,oi) => {
                    const isSel = selectedAnswers[cqId]===oi;
                    return (
                      <button key={oi} className={`eq-opt ${isSel?"sel":""}`} onClick={() => setSelectedAnswers(p => ({...p,[cqId]:oi}))}>
                        <span className={`eq-opt-letter ${isSel?"sel":""}`}>{"ABCD"[oi]}</span>
                        <span className="eq-opt-text">{opt}</span>
                        {isSel && <span className="eq-opt-check"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg></span>}
                      </button>
                    );
                  })}
                </div>

                <div className="eq-actions">
                  <div className="eq-act-left">
                    <button 
                      className="eq-btn eq-btn-mark-review" 
                      onClick={() => {
                        setMarked(p => ({ ...p, [cqId]: true }));
                        if (currentIndex < quiz.questions.length - 1) {
                          setCurrentIndex(currentIndex + 1);
                        }
                      }}
                    >
                      Mark for Review & Next
                    </button>
                    <button 
                      className="eq-btn eq-btn-clear" 
                      onClick={() => {
                        setSelectedAnswers(p => { const c = { ...p }; delete c[cqId]; return c; });
                        setMarked(p => { const c = { ...p }; delete c[cqId]; return c; });
                      }}
                    >
                      Clear Response
                    </button>
                  </div>
                  <div className="eq-act-right">
                    {currentIndex > 0 && (
                      <button className="eq-btn eq-btn-prev" onClick={() => setCurrentIndex(currentIndex - 1)}>
                        ← Back
                      </button>
                    )}
                    <button 
                      className="eq-btn eq-btn-save-next" 
                      onClick={() => {
                        setMarked(p => ({ ...p, [cqId]: false }));
                        if (currentIndex < quiz.questions.length - 1) {
                          setCurrentIndex(currentIndex + 1);
                        }
                      }}
                    >
                      {currentIndex < quiz.questions.length - 1 ? "Save & Next →" : "Save"}
                    </button>
                  </div>
                </div>
              </main>

              {/* Right: Sidebar */}
              <aside className="eq-sidebar">
                <div className="eq-side-counts">
                  {([
                    {k:"answered",l:"Answered",c:counts.answered,cl:"#22c55e"},
                    {k:"not-answered",l:"Not Answered",c:counts.notAnswered,cl:"#ef4444"},
                    {k:"not-visited",l:"Not Visited",c:counts.notVisited,cl:"#cbd5e1"},
                    {k:"review",l:"Review",c:counts.review,cl:"#8b5cf6"},
                    {k:"answered-review",l:"Ans & Marked",c:counts.answeredReview,cl:"#8b5cf6"}
                  ] as const).map(s => (
                    <div key={s.k} className={`eq-cnt-box ${s.k}`}><span style={{color:s.cl}}>{s.c}</span>{s.l}</div>
                  ))}
                </div>
                <div className="eq-palette-title">Question Palette</div>
                <div className="eq-palette">
                  {quiz.questions.map((q,i) => {
                    const status = getStatus(q._id);
                    return (
                      <button 
                        key={q._id} 
                        className={`eq-pal-btn ${status} ${i===currentIndex?"cur":""}`} 
                        onClick={() => setCurrentIndex(i)} 
                        title={`Q${i+1}`}
                      >
                        {i+1}
                        {status === "answered-review" && <span className="eq-pal-dot-green">✓</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="eq-legend">
                  {(Object.entries(STATUS_META) as [QStatus,{label:string;color:string}][]).map(([k,v]) => (
                    <div key={k} className="eq-leg-item">
                      <span className={`eq-leg-dot ${k}`}>
                        {k === "answered-review" && <span className="eq-pal-dot-green">✓</span>}
                      </span>
                      {v.label}
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          </>
        );
      })()}

      {/* ══ RESULTS ══ */}
      {!loading && quiz && phase === "results" && (() => {
        const total = quiz.questions.length*(quiz.marks||4);
        const pct = total>0?Math.max(0,Math.round((prog.score/total)*100)):0;
        return (
          <div className="eq-results-wrap">
            {/* Header */}
            <div className="eq-res-header">
              <div className="eq-res-header-inner">
                <div>
                  <span className="eq-res-badge">EXAMINATION COMPLETE</span>
                  <h1 className="eq-res-title">Performance Report</h1>
                </div>
                <button className="eq-btn eq-btn-primary" onClick={() => window.close()}>Close Window</button>
              </div>
            </div>
            {/* Score Cards */}
            <div className="eq-res-body">
              <div className="eq-res-grid">
                <div className="eq-res-card eq-res-score-card">
                  <div className="eq-ring">
                    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="5"/><circle cx="50" cy="50" r="42" fill="none" stroke="url(#sg)" strokeWidth="5" strokeDasharray={`${Math.max(0,pct)*2.64} 264`} strokeLinecap="round" transform="rotate(-90 50 50)" style={{transition:"stroke-dasharray 1.5s ease"}}/><defs><linearGradient id="sg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#a855f7"/><stop offset="100%" stopColor="#10b981"/></linearGradient></defs></svg>
                    <div className="eq-ring-text"><span className="eq-ring-val">{prog.score}</span><span className="eq-ring-sub">/ {total}</span></div>
                  </div>
                  <span className="eq-res-card-label">Total Score</span>
                </div>
                {[{l:"Accuracy",v:`${prog.accuracy}%`,c:"#22d3ee"},{l:"Correct",v:`${prog.correct}`,c:"#34d399"},{l:"Wrong",v:`${prog.attempted-prog.correct}`,c:"#f87171"},{l:"Skipped",v:`${prog.skipped}`,c:"#64748b"},{l:"Time",v:fmt(seconds),c:"#fff"}].map((c,i) => (
                  <div key={i} className="eq-res-card"><span className="eq-res-card-val" style={{color:c.c}}>{c.v}</span><span className="eq-res-card-label">{c.l}</span></div>
                ))}
              </div>

              <h3 className="eq-sol-heading">Detailed Solutions</h3>
              <div className="eq-sol-list">
                {quiz.questions.map((q,qi) => {
                  const sel=selectedAnswers[q._id]; const ok=sel===q.correctAnswer; const has=sel!==undefined;
                  return (
                    <div key={q._id} className="eq-sol-card" style={{borderLeftColor:has?(ok?"#10b981":"#ef4444"):"#475569", animationDelay:`${qi*0.04}s`}}>
                      <div className="eq-sol-head">
                        <span className="eq-sol-qn">Q{qi+1}</span>
                        <div style={{display:"flex",gap:8,alignItems:"center"}}>
                          <span className={`eq-sol-badge ${has?(ok?"ok":"wrong"):"skip"}`}>{has?(ok?`✓ +${quiz.marks}`:`✗ -${quiz.negativeMarks}`):"— Skipped"}</span>
                          <span className={`eq-tag-diff ${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
                        </div>
                      </div>
                      <p className="eq-sol-text">{q.text}</p>
                      <div className="eq-sol-opts">
                        {q.options.map((o,oi) => {
                          const tc=oi===q.correctAnswer, ts=oi===sel;
                          return (
                            <div key={oi} className={`eq-sol-opt ${tc?"correct":""} ${ts&&!ok?"wrong":""}`}>
                              <span className={`eq-sol-letter ${tc?"correct":""} ${ts&&!ok?"wrong":""}`}>{"ABCD"[oi]}</span>
                              <span>{o}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="eq-sol-expl"><strong>Explanation</strong><p>{q.explanation}</p></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/* ═══════════ ALL CSS ═══════════ */
const EXAM_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700&display=swap');

/* ── Root ── */
.eq-root { min-height:100vh; background:#07050c; color:#e2e8f0; font-family:'Inter','Plus Jakarta Sans',sans-serif; position:relative; overflow-x:hidden; }

/* ── Glows ── */
.eq-glow { position:fixed; border-radius:50%; filter:blur(160px); pointer-events:none; z-index:0; }
.eq-glow-1 { width:600px; height:600px; background:#a855f7; opacity:0.07; top:-15%; left:-10%; }
.eq-glow-2 { width:500px; height:500px; background:#06b6d4; opacity:0.05; bottom:-20%; right:-10%; }

/* ── Center Layout ── */
.eq-full-center { min-height:100vh; display:flex; flex-direction:column; justify-content:center; align-items:center; padding:24px; position:relative; z-index:1; }

/* ── Loading ── */
.eq-spinner { width:44px; height:44px; border-radius:50%; border:3px solid rgba(168,85,247,0.1); border-top-color:#a855f7; animation:eqSpin .7s linear infinite; }
@keyframes eqSpin { to{transform:rotate(360deg)} }
.eq-loading-text { color:#64748b; font-size:0.75rem; letter-spacing:3px; font-weight:600; margin-top:20px; text-transform:uppercase; }
.eq-loading-bar { width:200px; height:3px; background:rgba(255,255,255,0.04); border-radius:10px; margin-top:12px; overflow:hidden; }
.eq-loading-bar-fill { width:40%; height:100%; background:linear-gradient(90deg,#a855f7,#06b6d4); border-radius:10px; animation:eqLoad 1.2s ease-in-out infinite; }
@keyframes eqLoad { 0%{transform:translateX(-100%)} 100%{transform:translateX(350%)} }

/* ── Error ── */
.eq-error-card { background:rgba(15,11,28,0.8); backdrop-filter:blur(20px); border:1px solid rgba(239,68,68,0.2); border-radius:20px; padding:48px 40px; text-align:center; max-width:420px; }
.eq-error-icon { width:56px; height:56px; border-radius:50%; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.2); color:#f87171; font-size:1.5rem; font-weight:800; display:flex; align-items:center; justify-content:center; margin:0 auto 20px auto; }
.eq-error-card h2 { font-family:'Inter',sans-serif; font-size:1.3rem; font-weight:800; color:#fff; margin-bottom:8px; }
.eq-error-card p { color:#94a3b8; font-size:0.88rem; line-height:1.6; margin-bottom:24px; }

/* ── Buttons ── */
.eq-btn { font-family:'Inter',sans-serif; font-weight:600; font-size:0.82rem; border-radius:10px; cursor:pointer; transition:all .2s ease; border:none; display:inline-flex; align-items:center; gap:8px; padding:10px 20px; }
.eq-btn-primary { padding:10px 24px; color:#fff; background:linear-gradient(135deg,#a855f7,#6366f1); box-shadow:0 4px 20px rgba(168,85,247,0.25); }
.eq-btn-primary:hover { transform:translateY(-1px); box-shadow:0 6px 28px rgba(168,85,247,0.35); }
.eq-btn-submit { padding:9px 22px; color:#fff; background:linear-gradient(135deg,#10b981,#059669); box-shadow:0 2px 14px rgba(16,185,129,0.25); }
.eq-btn-submit:hover { transform:translateY(-1px); box-shadow:0 4px 20px rgba(16,185,129,0.35); }

/* TCS bottom action buttons */
.eq-btn-mark-review { background:#7c3aed; color:white; box-shadow:0 4px 14px rgba(124,58,237,0.3); }
.eq-btn-mark-review:hover { background:#8b5cf6; transform:translateY(-1px); box-shadow:0 6px 20px rgba(124,58,237,0.4); }
.eq-btn-clear { background:transparent; color:#94a3b8; border:1.5px solid #475569 !important; }
.eq-btn-clear:hover { background:rgba(255,255,255,0.03); border-color:#64748b !important; color:white; }
.eq-btn-save-next { background:#10b981; color:white; box-shadow:0 4px 14px rgba(16,185,129,0.3); }
.eq-btn-save-next:hover { background:#22c55e; transform:translateY(-1px); box-shadow:0 6px 20px rgba(16,185,129,0.4); }
.eq-btn-prev { background:rgba(255,255,255,0.02); color:#e2e8f0; border:1px solid rgba(255,255,255,0.1) !important; }
.eq-btn-prev:hover { background:rgba(255,255,255,0.05); }
.eq-btn-ghost { padding:9px 18px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08) !important; color:#e2e8f0; }
.eq-btn-ghost:hover { background:rgba(255,255,255,0.06); border-color:rgba(255,255,255,0.15) !important; }
.eq-btn-ghost.danger { color:#f87171; border-color:rgba(239,68,68,0.2) !important; }
.eq-btn-ghost.danger:hover { background:rgba(239,68,68,0.06); }
.eq-btn-ghost.accent { color:#a78bfa; border-color:rgba(139,92,246,0.25) !important; }
.eq-btn-ghost.accent:hover { background:rgba(139,92,246,0.06); }

/* ══════ PRE-START ══════ */
.eq-pre-card { background:rgba(12,8,24,0.85); backdrop-filter:blur(24px); border:1px solid rgba(168,85,247,0.12); border-radius:24px; padding:48px 44px; max-width:620px; width:100%; text-align:center; position:relative; z-index:1; box-shadow:0 20px 80px rgba(0,0,0,0.5); }
.eq-pre-header-deco { display:flex; flex-direction:column; align-items:center; margin-bottom:24px; }
.eq-pre-icon { width:68px; height:68px; border-radius:50%; background:linear-gradient(135deg,rgba(168,85,247,0.12),rgba(6,182,212,0.08)); border:1px solid rgba(168,85,247,0.2); display:flex; align-items:center; justify-content:center; color:#c084fc; box-shadow:0 0 40px rgba(168,85,247,0.15); }
.eq-pre-header-line { width:1px; height:28px; background:linear-gradient(180deg,rgba(168,85,247,0.3),transparent); margin-top:8px; }
.eq-pre-badge { display:inline-block; padding:5px 16px; border-radius:20px; background:rgba(168,85,247,0.08); color:#c084fc; font-size:0.68rem; font-weight:700; letter-spacing:2.5px; text-transform:uppercase; border:1px solid rgba(168,85,247,0.15); margin-bottom:20px; }
.eq-pre-title { font-family:'Inter',sans-serif; font-size:2rem; font-weight:900; color:#fff; margin-bottom:4px; background:linear-gradient(135deg,#fff 20%,#c084fc 80%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; line-height:1.2; }
.eq-pre-topic { color:#94a3b8; font-size:0.9rem; margin-bottom:32px; }

.eq-pre-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:28px; }
.eq-pre-stat { background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04); border-radius:14px; padding:18px 12px; display:flex; flex-direction:column; align-items:center; gap:6px; transition:all .2s ease; }
.eq-pre-stat:hover { border-color:rgba(255,255,255,0.1); background:rgba(255,255,255,0.035); transform:translateY(-2px); }
.eq-pre-stat-icon { width:40px; height:40px; border-radius:12px; display:flex; align-items:center; justify-content:center; background:rgba(168,85,247,0.08); color:#c084fc; border:1px solid rgba(168,85,247,0.12); }
.eq-pre-stat-icon.clock { background:rgba(6,182,212,0.08); color:#22d3ee; border-color:rgba(6,182,212,0.15); }
.eq-pre-stat-icon.correct { background:rgba(16,185,129,0.08); color:#34d399; border-color:rgba(16,185,129,0.15); }
.eq-pre-stat-icon.wrong { background:rgba(239,68,68,0.08); color:#f87171; border-color:rgba(239,68,68,0.15); }
.eq-pre-stat-val { font-size:1.2rem; font-weight:800; color:#fff; font-family:'Inter',sans-serif; }
.eq-pre-stat-label { font-size:0.65rem; color:#64748b; text-transform:uppercase; letter-spacing:1px; font-weight:600; }

.eq-pre-rules { text-align:left; border-radius:14px; padding:20px 24px; margin-bottom:28px; background:rgba(255,255,255,0.015); border:1px solid rgba(255,255,255,0.04); }
.eq-pre-rules-header { display:flex; align-items:center; gap:10px; color:#e2e8f0; font-size:0.82rem; font-weight:700; margin-bottom:14px; padding-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.04); }
.eq-pre-rules-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px 20px; }
.eq-pre-rule { display:flex; align-items:center; gap:10px; color:#94a3b8; font-size:0.78rem; line-height:1.5; }
.eq-pre-rule strong { color:#e2e8f0; }
.eq-rule-dot { width:8px; height:8px; border-radius:50%; flex-shrink:0; }
.eq-rule-dot.green { background:#34d399; } .eq-rule-dot.red { background:#f87171; } .eq-rule-dot.gray { background:#64748b; }
.eq-rule-dot.purple { background:#a78bfa; } .eq-rule-dot.amber { background:#fbbf24; } .eq-rule-dot.cyan { background:#22d3ee; }

.eq-btn-start { position:relative; display:flex; align-items:center; justify-content:center; gap:10px; width:100%; padding:16px 32px; border-radius:14px; border:none; font-weight:800; font-size:1rem; cursor:pointer; color:#fff; font-family:'Inter',sans-serif; background:linear-gradient(135deg,#a855f7 0%,#6366f1 50%,#06b6d4 100%); background-size:200% 200%; animation:eqGrad 5s ease infinite; box-shadow:0 6px 40px rgba(168,85,247,0.3); transition:all .25s ease; overflow:hidden; }
.eq-btn-start:hover { transform:translateY(-2px); box-shadow:0 10px 50px rgba(168,85,247,0.4); }
.eq-btn-start-glow { position:absolute; width:100%; height:100%; background:linear-gradient(90deg,transparent,rgba(255,255,255,0.1),transparent); animation:eqSheen 3s ease-in-out infinite; }
@keyframes eqGrad { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
@keyframes eqSheen { 0%{transform:translateX(-100%)} 100%{transform:translateX(100%)} }

.eq-pre-note { color:#475569; font-size:0.72rem; margin-top:16px; }

/* ══════ TOPBAR ══════ */
.eq-topbar { display:flex; justify-content:space-between; align-items:center; padding:0 24px; height:56px; background:rgba(7,5,12,0.95); border-bottom:1px solid rgba(255,255,255,0.05); backdrop-filter:blur(12px); position:sticky; top:0; z-index:100; }
.eq-topbar-left { display:flex; align-items:center; gap:16px; }
.eq-topbar-right { display:flex; align-items:center; gap:14px; }
.eq-topbar-brand { display:flex; align-items:center; gap:8px; }
.eq-brand-icon { width:30px; height:30px; border-radius:8px; display:flex; align-items:center; justify-content:center; background:linear-gradient(135deg,#a855f7,#06b6d4); color:#fff; font-weight:900; font-size:0.85rem; box-shadow:0 0 14px rgba(168,85,247,0.25); }
.eq-brand-text { font-weight:800; font-size:1.05rem; color:#fff; letter-spacing:-.3px; }
.eq-topbar-sep { width:1px; height:24px; background:rgba(255,255,255,0.06); }
.eq-topbar-title { font-weight:700; font-size:0.88rem; color:#fff; }
.eq-topbar-sub { font-size:0.68rem; color:#64748b; }

.eq-timer { display:flex; align-items:center; gap:7px; padding:6px 14px; border-radius:8px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); font-family:'JetBrains Mono',monospace; font-weight:700; font-size:0.95rem; color:#fff; transition:all .3s ease; }
.eq-timer.warn { background:rgba(251,191,36,0.08); border-color:rgba(251,191,36,0.3); color:#fbbf24; }
.eq-timer.crit { background:rgba(239,68,68,0.1); border-color:rgba(239,68,68,0.35); color:#f87171; animation:eqPulse 1s infinite; }
@keyframes eqPulse { 0%,100%{opacity:1} 50%{opacity:.5} }

/* ══════ BODY ══════ */
.eq-body { display:grid; grid-template-columns:1fr 280px; height:calc(100vh - 56px); }
.eq-main { padding:28px 36px; overflow-y:auto; }

.eq-q-head { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:20px; padding-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.04); }
.eq-q-num { font-weight:800; font-size:1.1rem; color:#fff; }
.eq-q-num span { color:#64748b; font-weight:500; font-size:.85rem; }
.eq-q-tags { display:flex; gap:8px; margin-top:8px; flex-wrap:wrap; }
.eq-tag-diff { padding:3px 10px; border-radius:6px; font-size:.68rem; font-weight:700; }
.eq-tag-diff.easy { background:rgba(16,185,129,0.08); color:#34d399; border:1px solid rgba(16,185,129,0.15); }
.eq-tag-diff.medium { background:rgba(251,191,36,0.08); color:#fbbf24; border:1px solid rgba(251,191,36,0.15); }
.eq-tag-diff.hard { background:rgba(239,68,68,0.08); color:#f87171; border:1px solid rgba(239,68,68,0.15); }
.eq-tag-sub { padding:3px 10px; border-radius:6px; font-size:.68rem; font-weight:600; background:rgba(255,255,255,0.025); color:#94a3b8; border:1px solid rgba(255,255,255,0.05); }
.eq-tag-status { padding:3px 10px; border-radius:6px; font-size:.68rem; font-weight:700; }
.eq-tag-status.not-visited { background:rgba(71,85,105,0.1); color:#94a3b8; }
.eq-tag-status.not-answered { background:rgba(239,68,68,0.08); color:#f87171; }
.eq-tag-status.answered { background:rgba(16,185,129,0.08); color:#34d399; }
.eq-tag-status.review { background:rgba(139,92,246,0.08); color:#a78bfa; }
.eq-tag-status.answered-review { background:rgba(6,182,212,0.08); color:#22d3ee; }

.eq-q-marks { display:flex; gap:10px; }
.eq-qm-plus { font-size:.82rem; font-weight:700; color:#34d399; padding:4px 10px; border-radius:6px; background:rgba(16,185,129,0.06); }
.eq-qm-minus { font-size:.82rem; font-weight:700; color:#f87171; padding:4px 10px; border-radius:6px; background:rgba(239,68,68,0.04); }
.eq-q-text { font-size:1.08rem; line-height:1.8; color:#fff; margin-bottom:28px; font-weight:400; }

/* Options */
.eq-opts { display:grid; gap:10px; margin-bottom:28px; }
.eq-opt { display:flex; align-items:center; gap:14px; padding:14px 18px; border-radius:12px; cursor:pointer; transition:all .2s ease; background:rgba(255,255,255,0.015); border:1.5px solid rgba(255,255,255,0.05); color:#e2e8f0; text-align:left; font-family:'Inter',sans-serif; position:relative; }
.eq-opt:hover { background:rgba(255,255,255,0.03); border-color:rgba(255,255,255,0.1); }
.eq-opt.sel { background:rgba(168,85,247,0.07); border-color:rgba(168,85,247,0.5); box-shadow:0 0 20px rgba(168,85,247,0.12); }
.eq-opt-letter { width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:.85rem; flex-shrink:0; background:rgba(255,255,255,0.03); color:#94a3b8; border:1.5px solid rgba(255,255,255,0.07); transition:all .2s ease; }
.eq-opt-letter.sel { background:#a855f7; color:#fff; border-color:#a855f7; box-shadow:0 0 12px rgba(168,85,247,0.3); }
.eq-opt-text { font-size:.92rem; line-height:1.5; }
.eq-opt-check { position:absolute; right:16px; color:#a855f7; }

/* Actions */
.eq-actions { display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.04); padding-top:20px; flex-wrap:wrap; gap:10px; }
.eq-act-left { display:flex; gap:10px; } .eq-act-right { display:flex; gap:10px; }

/* ══════ SIDEBAR ══════ */
.eq-sidebar { border-left:1px solid rgba(255,255,255,0.05); background:rgba(7,5,12,0.7); padding:20px; overflow-y:auto; display:flex; flex-direction:column; gap:18px; backdrop-filter:blur(8px); }
.eq-side-counts { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.eq-cnt-box { padding:10px 8px; border-radius:10px; text-align:center; background:rgba(255,255,255,0.015); border:1px solid rgba(255,255,255,0.03); }
.eq-cnt-box span { display:block; font-size:1.4rem; font-weight:800; }
.eq-cnt-box { font-size:.62rem; color:#64748b; font-weight:600; text-transform:uppercase; letter-spacing:.5px; }
.eq-palette-title { font-size:.82rem; font-weight:700; color:#94a3b8; }
.eq-palette { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; }
.eq-pal-btn { aspect-ratio:1/1; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:.82rem; cursor:pointer; transition:all .15s ease; font-family:'Inter',sans-serif; border:none; position:relative; }
.eq-pal-btn.not-visited { background:#cbd5e1; color:#334155; border-radius:4px; }
.eq-pal-btn.not-answered { background:#ef4444; color:#ffffff; border-radius:12px 12px 2px 2px; }
.eq-pal-btn.answered { background:#22c55e; color:#ffffff; border-radius: 2px 2px 12px 12px; }
.eq-pal-btn.review { background:#8b5cf6; color:#ffffff; border-radius:50%; }
.eq-pal-btn.answered-review { background:#8b5cf6; color:#ffffff; border-radius:50%; }
.eq-pal-dot-green { position:absolute; bottom:-2px; right:-2px; width:14px; height:14px; background:#22c55e; color:white; border-radius:50%; font-size:8px; display:flex; align-items:center; justify-content:center; border:1.5px solid #07050c; font-weight:900; }
.eq-pal-btn.cur { outline:2px solid #fff; outline-offset:1px; box-shadow:0 0 12px rgba(255,255,255,0.25); transform:scale(1.08); }
.eq-pal-btn:hover { transform:scale(1.08); }

.eq-legend { border-top:1px solid rgba(255,255,255,0.04); padding-top:14px; display:grid; gap:7px; }
.eq-leg-item { display:flex; align-items:center; gap:10px; font-size:.75rem; color:#94a3b8; }
.eq-leg-dot { width:16px; height:16px; flex-shrink:0; display:inline-block; position:relative; }
.eq-leg-dot.not-visited { background:#cbd5e1; border-radius:4px; }
.eq-leg-dot.not-answered { background:#ef4444; border-radius:6px 6px 2px 2px; }
.eq-leg-dot.answered { background:#22c55e; border-radius:2px 2px 6px 6px; }
.eq-leg-dot.review { background:#8b5cf6; border-radius:50%; }
.eq-leg-dot.answered-review { background:#8b5cf6; border-radius:50%; }

/* ══════ MODAL ══════ */
.eq-modal-bg { position:fixed; inset:0; background:rgba(0,0,0,0.75); backdrop-filter:blur(8px); z-index:1000; display:flex; justify-content:center; align-items:center; animation:eqFade .2s ease; }
@keyframes eqFade { from{opacity:0} to{opacity:1} }
.eq-modal { background:rgba(12,8,24,0.95); border:1px solid rgba(168,85,247,0.15); border-radius:20px; padding:32px; width:440px; max-width:92vw; box-shadow:0 24px 80px rgba(0,0,0,0.7); animation:eqSlide .25s ease; }
@keyframes eqSlide { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }
.eq-modal h3 { font-family:'Inter',sans-serif; color:#fff; font-size:1.2rem; font-weight:800; margin-bottom:16px; text-align:center; }
.eq-modal-icon { display:flex; justify-content:center; margin-bottom:16px; color:#fbbf24; }
.eq-modal-counts { display:flex; gap:12px; margin-bottom:16px; }
.eq-mc { flex:1; text-align:center; padding:12px 8px; border-radius:10px; font-size:.7rem; font-weight:600; color:#94a3b8; }
.eq-mc span { display:block; font-size:1.4rem; font-weight:800; margin-bottom:2px; }
.eq-mc.answered { background:rgba(16,185,129,0.06); } .eq-mc.answered span { color:#34d399; }
.eq-mc.not-answered { background:rgba(239,68,68,0.05); } .eq-mc.not-answered span { color:#f87171; }
.eq-mc.review { background:rgba(139,92,246,0.06); } .eq-mc.review span { color:#a78bfa; }
.eq-modal-warn { color:#94a3b8; font-size:.82rem; text-align:center; margin-bottom:20px; }
.eq-modal-actions { display:flex; gap:12px; justify-content:flex-end; }

/* ══════ RESULTS ══════ */
.eq-results-wrap { position:relative; z-index:1; }
.eq-res-header { padding:28px 24px; background:linear-gradient(180deg,rgba(16,185,129,0.04),transparent); border-bottom:1px solid rgba(255,255,255,0.04); }
.eq-res-header-inner { max-width:1000px; margin:0 auto; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
.eq-res-badge { display:inline-block; padding:5px 14px; border-radius:20px; background:rgba(16,185,129,0.08); color:#34d399; font-size:.68rem; font-weight:700; letter-spacing:2px; text-transform:uppercase; border:1px solid rgba(16,185,129,0.2); }
.eq-res-title { font-family:'Inter',sans-serif; font-size:1.8rem; font-weight:900; color:#fff; margin-top:8px; }
.eq-res-body { max-width:1000px; margin:0 auto; padding:0 24px 48px; }
.eq-res-grid { display:grid; grid-template-columns:180px repeat(5,1fr); gap:12px; margin-bottom:32px; margin-top:24px; }
.eq-res-card { background:rgba(15,11,28,0.6); border:1px solid rgba(255,255,255,0.04); border-radius:14px; padding:20px 14px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.eq-res-score-card { grid-row:span 1; }
.eq-ring { position:relative; width:100px; height:100px; }
.eq-ring svg { width:100%; height:100%; }
.eq-ring-text { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.eq-ring-val { font-size:1.5rem; font-weight:900; color:#fff; line-height:1; }
.eq-ring-sub { font-size:.68rem; color:#64748b; }
.eq-res-card-val { font-size:1.4rem; font-weight:800; }
.eq-res-card-label { font-size:.65rem; color:#64748b; text-transform:uppercase; font-weight:600; letter-spacing:.5px; margin-top:8px; }

.eq-sol-heading { font-family:'Inter',sans-serif; color:#fff; font-size:1.25rem; font-weight:800; margin-bottom:20px; }
.eq-sol-list { display:grid; gap:16px; }
.eq-sol-card { background:rgba(15,11,28,0.6); border:1px solid rgba(255,255,255,0.04); border-radius:14px; padding:24px; border-left:4px solid; animation:eqSlide .35s ease forwards; opacity:0; }
.eq-sol-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px; }
.eq-sol-qn { font-weight:800; color:#c084fc; font-size:.88rem; }
.eq-sol-badge { font-size:.76rem; font-weight:700; padding:3px 10px; border-radius:6px; }
.eq-sol-badge.ok { color:#34d399; background:rgba(16,185,129,0.08); }
.eq-sol-badge.wrong { color:#f87171; background:rgba(239,68,68,0.06); }
.eq-sol-badge.skip { color:#64748b; background:rgba(71,85,105,0.08); }
.eq-sol-text { color:#fff; font-size:.98rem; line-height:1.7; margin-bottom:18px; }
.eq-sol-opts { display:grid; gap:8px; }
.eq-sol-opt { display:flex; align-items:center; gap:12px; padding:10px 14px; border-radius:10px; background:rgba(255,255,255,0.012); border:1px solid rgba(255,255,255,0.04); font-size:.86rem; color:#e2e8f0; }
.eq-sol-opt.correct { background:rgba(16,185,129,0.05); border-color:rgba(16,185,129,0.25); }
.eq-sol-opt.wrong { background:rgba(239,68,68,0.05); border-color:rgba(239,68,68,0.25); }
.eq-sol-letter { width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:.76rem; flex-shrink:0; background:rgba(255,255,255,0.03); color:#94a3b8; border:1px solid rgba(255,255,255,0.06); }
.eq-sol-letter.correct { background:#10b981; color:#fff; border-color:#10b981; }
.eq-sol-letter.wrong { background:#ef4444; color:#fff; border-color:#ef4444; }
.eq-sol-expl { margin-top:16px; padding:14px 18px; border-radius:10px; background:rgba(255,255,255,0.012); border:1px solid rgba(255,255,255,0.04); }
.eq-sol-expl strong { color:#fff; font-size:.8rem; display:block; margin-bottom:4px; }
.eq-sol-expl p { color:#94a3b8; font-size:.8rem; line-height:1.7; margin:0; }

@media(max-width:900px) {
  .eq-body { grid-template-columns:1fr; }
  .eq-sidebar { display:none; }
  .eq-res-grid { grid-template-columns:repeat(3,1fr); }
  .eq-res-score-card { grid-column:span 3; }
  .eq-pre-stats { grid-template-columns:repeat(2,1fr); }
  .eq-pre-rules-grid { grid-template-columns:1fr; }
}
`;
