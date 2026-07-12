"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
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
import { getAccount } from "../appwrite/client";

import { getBackendUrl } from "../lib/config";

const backendUrl = getBackendUrl();

// Types
interface Question {
  id: number;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  subtopic: string;
  expectedTime: number; // in seconds
  aiInsights: {
    commonMistake: string;
    shortcut: string;
    rootCause: string;
  };
}

// Sample Quiz Questions representing USP (Physics - Mechanics & Thermodynamics)
const sampleQuestions: Question[] = [
  {
    id: 1,
    text: "A block of mass m is suspended from a pulley system of mass M. If the elevator accelerates upward at acceleration a, what is the tension T in the string? (Neglect pulley friction)",
    options: [
      "T = m(g + a)",
      "T = 2m(g + a)M / (2m + M)",
      "T = m(g - a)",
      "T = m(g + a)(1 + M/m)"
    ],
    correctAnswer: 1,
    explanation: "Using pseudo-force in the accelerating frame of the elevator, the effective gravity is (g + a). Setting up the free-body diagram for the multi-body pulley system yields the tension value T = 2mM(g + a) / (2m + M).",
    difficulty: "Medium",
    topic: "Physics",
    subtopic: "NLM (Pulleys)",
    expectedTime: 60,
    aiInsights: {
      commonMistake: "Forgetting to include the upward pseudo force, leading to choosing option A, T = m(g + a). This is a classical frame-of-reference trap.",
      shortcut: "Use the reduced mass concept. In an accelerating frame, simply substitute g with g_eff = (g + a). The reduced mass of the pulley system is μ = mM/(m+M), giving immediate bounds.",
      rootCause: "Weakness in identifying non-inertial frames of reference and applying D'Alembert's pseudo-forces."
    }
  },
  {
    id: 2,
    text: "A heavy block is kept on a rough inclined plane of inclination θ = 37° with static friction coefficient μ = 0.6. If a force is applied parallel to the incline to move it up, what is the minimum force required?",
    options: [
      "F = mg(sin θ - μ cos θ)",
      "F = mg(sin θ + μ cos θ)",
      "F = mg cos θ",
      "F = mg(μ sin θ + cos θ)"
    ],
    correctAnswer: 1,
    explanation: "To push the block up the plane, the applied force must overcome both gravity along the plane (mg sin θ) and the maximum static friction force acting downwards (f_s = μ N = μ mg cos θ). Thus, F = mg(sin θ + μ cos θ).",
    difficulty: "Hard",
    topic: "Physics",
    subtopic: "Friction (Inclined Plane)",
    expectedTime: 75,
    aiInsights: {
      commonMistake: "Assuming friction acts upwards along the incline to support the force, selecting Option A. Friction always opposes the impending relative motion.",
      shortcut: "Check limiting cases. If μ = 0, the force must be mg sin θ (force to hold/slide up smooth incline). Only Options A and B reduce to mg sin θ. Since we push UP, force must exceed mg sin θ, leaving only Option B.",
      rootCause: "Misunderstanding the directional state of static friction and boundary condition analysis."
    }
  },
  {
    id: 3,
    text: "A car is negotiating a curved banked road of radius R and banking angle θ. If the coefficient of friction is μ, what is the maximum safe velocity to avoid slipping outwards?",
    options: [
      "v = √[ gR (tan θ + μ) / (1 - μ tan θ) ]",
      "v = √[ gR (tan θ - μ) / (1 + μ tan θ) ]",
      "v = √[ gR tan θ ]",
      "v = √[ gR μ ]"
    ],
    correctAnswer: 0,
    explanation: "Resolving forces vertically and horizontally in circular motion: N cos θ - f sin θ = mg, and N sin θ + f cos θ = mv²/R. Setting f = μ N for maximum velocity gives the standard banked curve limit v = √[ gR(tan θ + μ) / (1 - μ tan θ) ].",
    difficulty: "Hard",
    topic: "Physics",
    subtopic: "Circular Motion (Banking)",
    expectedTime: 90,
    aiInsights: {
      commonMistake: "Confusing maximum speed with minimum speed (which yields option B), or assuming no friction (option C).",
      shortcut: "Dimensional matching: all options have units of speed. If friction μ approaches 0, safe speed is √[gR tan θ] (perfect banking). Only Option A and B satisfy this, and max velocity must increase with positive friction, so it must be Option A.",
      rootCause: "Struggling with simultaneous resolution of centripetal forces and static friction vectors."
    }
  },
  {
    id: 4,
    text: "A Carnot engine works between a hot reservoir at 600K and a cold reservoir at 300K. What is the maximum possible thermal efficiency of this engine?",
    options: [
      "25%",
      "50%",
      "66.6%",
      "75%"
    ],
    correctAnswer: 1,
    explanation: "The maximum efficiency η of a Carnot engine is given by η = 1 - T_cold/T_hot. Plugging in the temperatures: η = 1 - 300/600 = 1 - 0.5 = 50%.",
    difficulty: "Easy",
    topic: "Physics",
    subtopic: "Thermodynamics (Entropy)",
    expectedTime: 40,
    aiInsights: {
      commonMistake: "Confusing Celsius and Kelvin scale conversions, or reversing the ratio to T_hot/T_cold which leads to calculations larger than 100%.",
      shortcut: "Efficiency is strictly 1 - (smaller temp / larger temp). Quick math: 1 - 300/600 = 50%.",
      rootCause: "Lack of understanding of the second law of thermodynamics and temperature scale rules."
    }
  }
];

export default function AQuizDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string } | null>(null);

  const handleSessionExpired = useCallback(() => {
    window.localStorage.removeItem('aq_token');
    window.localStorage.removeItem('aq_user');
    setCurrentUser(null);
    router.push('/login');
  }, [router]);

  const handleLogout = async () => {
    // Attempt Appwrite session deletion asynchronously so it doesn't block local logout if Appwrite is offline/unavailable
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

    // Clear local storage and redirect to login immediately
    handleSessionExpired();
  };

  const handleRoleSwitch = (newRole: string) => {
    const updatedUser = {
      ...currentUser,
      role: newRole,
      name: `Bypass ${newRole}`,
      email: `${newRole.toLowerCase()}-bypass@aquiz.com`
    };
    window.localStorage.setItem('aq_token', `bypass_token_${newRole}`);
    window.localStorage.setItem('aq_user', JSON.stringify(updatedUser));
    setCurrentUser(updatedUser as any);
    
    // Refresh lists with new token
    const token = `bypass_token_${newRole}`;
    fetchAllQuizzes(token);
    fetchEnrolledQuizzes(token);
    fetchMyAttempts(token);
  };


  const [activeTeacherSection, setActiveTeacherSection] = useState<'createQuiz' | 'addStudent' | 'createdQuizzes' | 'assignQuiz'>('createdQuizzes');
  const [allQuizzes, setAllQuizzes] = useState<any[]>([]);
  const [enrolledQuizzes, setEnrolledQuizzes] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [reportStudentId, setReportStudentId] = useState('');
  const [studentReport, setStudentReport] = useState<any[]>([]);
  const [reportMessage, setReportMessage] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentPassword, setNewStudentPassword] = useState('');
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignQuizId, setAssignQuizId] = useState('');

  // Categories, Subjects & Practice Modes states for student dashboard
  const [categories, setCategories] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedPracticeMode, setSelectedPracticeMode] = useState<string>('');
  const [activeStudentTab, setActiveStudentTab] = useState<'practice' | 'reports' | 'profile' | 'register-quiz'>('practice');
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  // Custom quiz creation states
  const [quizTitle, setQuizTitle] = useState('');
  const [quizTopic, setQuizTopic] = useState('');
  const [quizDuration, setQuizDuration] = useState('10');
  const [quizMarks, setQuizMarks] = useState('4');
  const [quizNegativeMarks, setQuizNegativeMarks] = useState('1');
  const [quizQuestions, setQuizQuestions] = useState<any[]>([
    {
      text: '',
      options: ['', '', '', ''],
      correctAnswer: 0,
      explanation: '',
      difficulty: 'Medium',
      topic: '',
      subtopic: '',
      expectedTime: 60,
      aiInsights: { commonMistake: '', shortcut: '', rootCause: '' }
    }
  ]);

  const addQuestionField = () => {
    setQuizQuestions([
      ...quizQuestions,
      {
        text: '',
        options: ['', '', '', ''],
        correctAnswer: 0,
        explanation: '',
        difficulty: 'Medium',
        topic: '',
        subtopic: '',
        expectedTime: 60,
        aiInsights: { commonMistake: '', shortcut: '', rootCause: '' }
      }
    ]);
  };

  const removeQuestionField = (index: number) => {
    if (quizQuestions.length > 1) {
      setQuizQuestions(quizQuestions.filter((_, i) => i !== index));
    }
  };

  const handleQuestionChange = (index: number, field: string, value: any) => {
    const updated = [...quizQuestions];
    if (field.startsWith('aiInsights.')) {
      const subfield = field.split('.')[1];
      updated[index].aiInsights = {
        ...updated[index].aiInsights,
        [subfield]: value
      };
    } else if (field.startsWith('options.')) {
      const optIdx = parseInt(field.split('.')[1]);
      const updatedOpts = [...updated[index].options];
      updatedOpts[optIdx] = value;
      updated[index].options = updatedOpts;
    } else {
      updated[index] = {
        ...updated[index],
        [field]: value
      };
    }
    setQuizQuestions(updated);
  };

  const createQuizAccount = async () => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    try {
      const formattedQuestions = quizQuestions.map(q => ({
        ...q,
        topic: q.topic || quizTopic
      }));

      const response = await fetch(`${backendUrl}/api/v1/quizzes`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: quizTitle,
          topic: quizTopic,
          duration: Number(quizDuration),
          marks: Number(quizMarks),
          negativeMarks: Number(quizNegativeMarks),
          questions: formattedQuestions
        })
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setReportMessage(`Quiz "${result.data.title}" created successfully.`);
        setQuizTitle('');
        setQuizTopic('');
        setQuizQuestions([
          {
            text: '',
            options: ['', '', '', ''],
            correctAnswer: 0,
            explanation: '',
            difficulty: 'Medium',
            topic: '',
            subtopic: '',
            expectedTime: 60,
            aiInsights: { commonMistake: '', shortcut: '', rootCause: '' }
          }
        ]);
        fetchAllQuizzes(token);
      } else {
        setReportMessage(result.message || 'Create quiz failed');
      }
    } catch (error: any) {
      setReportMessage(error.message || 'Create quiz failed');
    }
  };

  const fetchAllQuizzes = async (token: string) => {
    try {
      let url = `${backendUrl}/api/v1/quizzes`;
      const params = [];
      if (selectedCategory) params.push(`category=${selectedCategory}`);
      if (selectedSubject) params.push(`subject=${selectedSubject}`);
      if (selectedPracticeMode) params.push(`practiceType=${selectedPracticeMode}`);
      if (params.length > 0) {
        url += `?${params.join('&')}`;
      }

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
    }
  };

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

  const fetchMyAttempts = async (token: string) => {
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/attempts/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setAttempts(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch attempts', error);
    }
  };

  const fetchStudentReport = async () => {
    if (!reportStudentId) {
      setStudentReport([]);
      setReportMessage('Enter a student ID to load their report.');
      return;
    }
    const token = window.localStorage.getItem('aq_token');
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/attempts/user/${reportStudentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setStudentReport(result.data || []);
        setReportMessage(`Loaded ${result.count} attempts for student ${reportStudentId}`);
      } else {
        setStudentReport([]);
        setReportMessage(result.message || 'Unable to load report');
      }
    } catch (error: any) {
      setStudentReport([]);
      setReportMessage(error.message || 'Unable to load report');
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
        setReportMessage('Enrolled successfully. Check your enrolled quizzes.');
      } else {
        setReportMessage(result.message || 'Enrollment failed');
      }
    } catch (error: any) {
      setReportMessage(error.message || 'Enrollment failed');
    }
  };

  const handleAssignQuiz = async (quizId: string, studentId: string) => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/${quizId}/assign`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId })
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      setReportMessage(response.ok ? 'Quiz assigned successfully.' : result.message || 'Assign failed');
    } catch (error: any) {
      setReportMessage(error.message || 'Assign failed');
    }
  };

  const createStudentAccount = async () => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    try {
      const response = await fetch(`${backendUrl}/api/v1/auth/create-student`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newStudentName, email: newStudentEmail, password: newStudentPassword })
      });
      if (response.status === 401) {
        handleSessionExpired();
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setReportMessage(`Student ${result.data.name} created successfully.`);
        setNewStudentName('');
        setNewStudentEmail('');
        setNewStudentPassword('');
      } else {
        setReportMessage(result.message || 'Create student failed');
      }
    } catch (error: any) {
      setReportMessage(error.message || 'Create student failed');
    }
  };

  // Re-fetch quizzes when filter changes
  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (token) {
      fetchAllQuizzes(token);
    }
  }, [selectedCategory, selectedSubject, selectedPracticeMode]);

  // Fetch subjects when category changes
  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (!token || !selectedCategory) {
      setSubjects([]);
      setSelectedSubject('');
      setSelectedPracticeMode('');
      return;
    }

    setLoadingSubjects(true);
    fetch(`${backendUrl}/api/v1/subjects?category=${selectedCategory}`, {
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
  }, [selectedCategory, handleSessionExpired]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab === "profile" || tab === "reports" || tab === "practice") {
        setActiveStudentTab(tab as any);
      }
    }
  }, []);

  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    const storedUser = window.localStorage.getItem('aq_user');
    
    if (!token || !storedUser) {
      window.localStorage.removeItem('aq_token');
      window.localStorage.removeItem('aq_user');
      router.push('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      if (!parsedUser || !parsedUser.role) {
        throw new Error("Invalid user data structure");
      }
      setCurrentUser(parsedUser);
    } catch (e) {
      console.error("Failed to parse user session:", e);
      window.localStorage.removeItem('aq_token');
      window.localStorage.removeItem('aq_user');
      router.push('/login');
      return;
    }

    // Load categories
    setLoadingCategories(true);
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
          setCategories(res.data || []);
        }
      })
      .catch(err => console.error("Error loading categories", err))
      .finally(() => setLoadingCategories(false));

    fetchAllQuizzes(token);
    fetchEnrolledQuizzes(token);
    fetchMyAttempts(token);
  }, [router, handleSessionExpired]);

  useEffect(() => {
    const handleFocus = () => {
      const token = window.localStorage.getItem('aq_token');
      if (token) {
        fetchAllQuizzes(token);
        fetchEnrolledQuizzes(token);
        fetchMyAttempts(token);
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  // Quiz taking state variables
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSeconds, setQuizSeconds] = useState(0);
  const [questionTimers, setQuestionTimers] = useState<Record<string, number>>({});
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationProgress, setEvaluationProgress] = useState("");
  const [showResults, setShowResults] = useState(false);

  // Clock ticks for active active quiz timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (quizStarted && activeQuiz && !isEvaluating) {
      interval = setInterval(() => {
        setQuizSeconds(prev => prev + 1);
        const activeQuestionsList = activeQuiz.questions || sampleQuestions;
        if (activeQuestionsList.length > 0 && activeQuestionsList[currentQuestionIndex]) {
          const currentQ = activeQuestionsList[currentQuestionIndex];
          const qId = currentQ._id || String(currentQ.id);
          setQuestionTimers(prev => ({
            ...prev,
            [qId]: (prev[qId] || 0) + 1
          }));
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [quizStarted, activeQuiz, currentQuestionIndex, isEvaluating]);

  const handleStartQuiz = (quiz: any) => {
    setActiveQuiz(quiz);
    setQuizStarted(true);
    setShowResults(false);
    setQuizSeconds(0);
    setQuestionTimers({});
    setSelectedAnswers({});
    setCurrentQuestionIndex(0);
    setIsEvaluating(false);
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setSelectedAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
  };

  const navigateQuestion = (index: number) => {
    setCurrentQuestionIndex(index);
  };

  const handleSubmitQuiz = async () => {
    setIsEvaluating(true);
    const stages = [
      "Evaluation Service: Checking answers...",
      "Evaluation Service: Applying marking guidelines...",
      "Analytics Engine: Generating reports...",
      "Done!"
    ];

    let currentStage = 0;
    const progressInterval = setInterval(async () => {
      if (currentStage < stages.length) {
        setEvaluationProgress(stages[currentStage]);
        currentStage++;
      } else {
        clearInterval(progressInterval);
        setIsEvaluating(false);
        setShowResults(true);

        // Calculate score
        const activeQuestionsList = activeQuiz.questions || sampleQuestions;
        let score = 0;
        let correctCount = 0;
        const responses: any[] = [];

        const quizMarks = activeQuiz.marks !== undefined ? activeQuiz.marks : 4;
        const quizNegativeMarks = activeQuiz.negativeMarks !== undefined ? activeQuiz.negativeMarks : 1;

        activeQuestionsList.forEach((q: any) => {
          const qId = q._id || String(q.id);
          const selected = selectedAnswers[qId];
          const isCorrect = selected === q.correctAnswer;
          if (isCorrect) {
            score += quizMarks;
            correctCount++;
          } else if (selected !== undefined) {
            score -= quizNegativeMarks;
          }

          responses.push({
            questionId: qId,
            selectedOption: selected !== undefined ? selected : -1,
            timeSpent: questionTimers[qId] || 0,
            isCorrect
          });
        });

        const myAccuracy = activeQuestionsList.length > 0 ? Math.round((correctCount / activeQuestionsList.length) * 100) : 0;

        // If it's a backend quiz, submit to backend
        const token = window.localStorage.getItem('aq_token');
        if (token && activeQuiz._id && !String(activeQuiz._id).startsWith('local')) {
          try {
            const response = await fetch(`${backendUrl}/api/v1/quizzes/${activeQuiz._id}/submit`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                responses: responses.map(r => ({
                  questionId: r.questionId,
                  selectedOption: r.selectedOption,
                  timeSpent: r.timeSpent
                })),
                totalTimeSpent: quizSeconds
              })
            });
            if (response.status === 401) {
              handleSessionExpired();
              return;
            }
            fetchMyAttempts(token);
          } catch (e) {
            console.error("Failed to submit attempt to backend", e);
          }
        } else {
          // Prepend local attempt
          const newLocalAttempt = {
            _id: `local_${Date.now()}`,
            quiz: {
              title: activeQuiz.title,
              topic: activeQuiz.topic,
              duration: activeQuiz.duration
            },
            score: score,
            accuracy: myAccuracy,
            totalTimeSpent: quizSeconds,
            submittedAt: new Date().toISOString()
          };
          setAttempts(prev => [newLocalAttempt, ...prev]);
        }
      }
    }, 900);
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
          {/* Student Navigation Links */}
          {currentUser?.role === 'Student' && (
            <>
              <button 
                className={`nav-button ${activeStudentTab === 'profile' ? 'active' : ''}`} 
                onClick={() => {
                  setActiveStudentTab('profile' as any);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <User size={18} />
                <span>Student Profile</span>
              </button>
              <button 
                className={`nav-button ${activeStudentTab === 'practice' ? 'active' : ''}`}
                onClick={() => {
                  setActiveStudentTab('practice');
                  const token = window.localStorage.getItem('aq_token');
                  if (token) fetchAllQuizzes(token);
                }}
              >
                <BookOpen size={18} />
                <span>Practice Hub</span>
              </button>
              <button 
                className={`nav-button ${activeStudentTab === 'register-quiz' ? 'active' : ''}`}
                onClick={() => {
                  setActiveStudentTab('practice');
                  const token = window.localStorage.getItem('aq_token');
                  if (token) fetchAllQuizzes(token);
                }}
              >
                <Sparkles size={18} color="var(--secondary)" />
                <span>Register Quiz</span>
              </button>
              <button 
                className={`nav-button ${activeStudentTab === 'reports' ? 'active' : ''}`}
                onClick={() => {
                  setActiveStudentTab('reports');
                  const token = window.localStorage.getItem('aq_token');
                  if (token) fetchMyAttempts(token);
                }}
              >
                <LineChart size={18} />
                <span>Performance Reports</span>
              </button>
            </>
          )}

          {/* Teacher/Admin Navigation Links */}
          {(currentUser?.role === 'Teacher' || currentUser?.role === 'Admin') && (
            <>
              <button className="nav-button active">
                <Activity size={18} />
                <span>Teacher Dashboard</span>
              </button>
              <button className="nav-button" onClick={() => window.open('/create-quiz', '_blank')}>
                <BookOpen size={18} color="var(--primary)" />
                <span>Register/Create Quiz</span>
              </button>
              <button className="nav-button" onClick={() => router.push('/add-student')}>
                <Users size={18} color="var(--secondary)" />
                <span>Register Student</span>
              </button>
              <button className="nav-button" onClick={() => router.push('/created-quizzes')}>
                <Award size={18} color="var(--accent)" />
                <span>Created Quizzes</span>
              </button>
              <button className="nav-button" onClick={() => router.push('/assign-quiz')}>
                <CheckCircle2 size={18} color="var(--warning)" />
                <span>Assign Quiz</span>
              </button>
            </>
          )}

          {/* Parent Navigation Links */}
          {currentUser?.role === 'Parent' && (
            <>
              <button className="nav-button active">
                <User size={18} />
                <span>Parent Dashboard</span>
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* Quick Role Switcher */}
          <div style={{ padding: '0 8px' }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Switch Role (Bypass)</label>
            <select
              value={currentUser?.role || 'Student'}
              onChange={(e) => handleRoleSwitch(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(15, 11, 28, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: 'white',
                fontSize: '0.85rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="Student">Student</option>
              <option value="Teacher">Teacher</option>
              <option value="Parent">Parent</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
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
              {currentUser?.role === 'Teacher' || currentUser?.role === 'Admin' ? 'AQuiz Teacher Dashboard Portal' : 'AQuiz Student Profile Portal'}
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
              {currentUser?.role === 'Teacher' || currentUser?.role === 'Admin'
                ? 'Manage quizzes, register students, track active assignments, and review detailed reports.'
                : 'Detailed performance metrics, quiz reports, and student configuration in one dashboard.'}
            </p>
          </div>
        </header>

        {reportMessage && (
          <div className="glass" style={{ padding: "14px 24px", borderLeft: "4px solid var(--primary)", background: "rgba(168, 85, 247, 0.08)", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", borderRadius: "12px", animation: "fadeIn 0.3s ease" }}>
            <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>{reportMessage}</span>
            <button onClick={() => setReportMessage('')} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: "1.1rem", padding: "0 4px" }}>✕</button>
          </div>
        )}

        <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
          
          {/* Profile & Stats Header */}
          <div className="grid-2col" style={{ gridTemplateColumns: "1fr 2fr" }}>
            {/* Profile Card */}
            <div className="glass" style={{ padding: "30px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", justifyContent: "center" }}>
              <div style={{
                width: "90px",
                height: "90px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, var(--primary), var(--secondary))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "2.5rem",
                fontWeight: "bold",
                color: "white",
                marginBottom: "16px",
                boxShadow: "0 0 20px var(--primary-glow)",
                border: "2px solid rgba(255, 255, 255, 0.2)"
              }}>
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : (currentUser?.role === 'Teacher' ? 'T' : 'S')}
              </div>
              
              <h2 style={{ fontSize: "1.6rem", marginBottom: "4px" }}>
                {currentUser?.name || (currentUser?.role === 'Teacher' ? 'Teacher Profile' : 'Student Profile')}
              </h2>
              
              <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "16px" }}>
                {currentUser?.email || (currentUser?.role === 'Teacher' ? 'teacher@aquiz.edu' : 'student@aquiz.edu')}
              </p>
              
              <span className="logo-badge" style={{ fontSize: "0.75rem", padding: "4px 12px", borderRadius: "20px", background: "rgba(168, 85, 247, 0.15)" }}>
                {currentUser?.role || "Student"} {currentUser?.role === 'Teacher' ? 'Educator' : currentUser?.role === 'Admin' ? 'Administrator' : 'Aspirant'}
              </span>
            </div>

            {/* Stats Overview */}
            <div className="glass" style={{ padding: "30px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              {currentUser?.role === 'Teacher' || currentUser?.role === 'Admin' ? (
                <>
                  <h3 style={{ fontSize: "1.25rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <TrendingUp size={20} color="var(--secondary)" />
                    Teacher Overview Summary
                  </h3>
                  
                  <div className="stat-grid" style={{ marginBottom: 0 }}>
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Published Quizzes</div>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary)" }}>
                        {allQuizzes.length}
                      </div>
                    </div>
                    
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Target Topics</div>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent)" }}>
                        {Array.from(new Set(allQuizzes.map(q => q.topic))).length}
                      </div>
                    </div>
                    
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Class Status</div>
                      <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--primary)", height: "40px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        Active Educator
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "1.25rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <TrendingUp size={20} color="var(--primary)" />
                    Performance Summary
                  </h3>
                  
                  <div className="stat-grid" style={{ marginBottom: 0 }}>
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Quizzes Taken</div>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary)" }}>
                        {attempts.length}
                      </div>
                    </div>
                    
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Avg Score</div>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent)" }}>
                        {attempts.length > 0 
                          ? `${Math.round(attempts.reduce((acc, curr) => acc + (curr.score || 0), 0) / attempts.length)} / 16`
                          : "0 / 16"}
                      </div>
                    </div>
                    
                    <div className="glass" style={{ padding: "16px", background: "rgba(255,255,255,0.02)", textAlign: "center" }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: "4px" }}>Avg Accuracy</div>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--primary)" }}>
                        {attempts.length > 0 
                          ? `${Math.round(attempts.reduce((acc, curr) => acc + (curr.accuracy || 0), 0) / attempts.length)}%`
                          : "0%"}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Teacher Quick Action 4 Square Cards */}
          {(currentUser?.role === 'Teacher' || currentUser?.role === 'Admin') && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
              
              {/* Card 1: Create Quiz */}
              <div 
                className="glass"
                onClick={() => window.open('/create-quiz', '_blank')}
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  cursor: 'pointer',
                  border: activeTeacherSection === 'createQuiz' ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                  boxShadow: activeTeacherSection === 'createQuiz' ? 'var(--shadow-neon)' : 'none',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(168, 85, 247, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                  marginBottom: '12px'
                }}>
                  <BookOpen size={22} />
                </div>
                <h4 style={{ fontSize: '1.05rem', marginBottom: '4px', color: 'white' }}>Register/Create Quiz</h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Manually compile questions & rules</p>
              </div>

              {/* Card 2: Add Student */}
              <div 
                className="glass"
                onClick={() => router.push('/add-student')}
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(6, 182, 212, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--secondary)',
                  marginBottom: '12px'
                }}>
                  <Users size={22} />
                </div>
                <h4 style={{ fontSize: '1.05rem', marginBottom: '4px', color: 'white' }}>Register Student</h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Register new student credentials</p>
              </div>

              {/* Card 3: Created Quizzes */}
              <div 
                className="glass"
                onClick={() => router.push('/created-quizzes')}
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  transition: 'all 0.3s ease',
                  position: 'relative'
                }}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent)',
                  marginBottom: '12px'
                }}>
                  <Award size={22} />
                  {allQuizzes.length > 0 && (
                    <span style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'var(--accent)',
                      color: 'white',
                      fontSize: '0.65rem',
                      fontWeight: 'bold',
                      borderRadius: '50%',
                      width: '18px',
                      height: '18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {allQuizzes.length}
                    </span>
                  )}
                </div>
                <h4 style={{ fontSize: '1.05rem', marginBottom: '4px', color: 'white' }}>Created Quizzes</h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {allQuizzes.length > 0 ? `Currently publishing ${allQuizzes.length} tests` : 'No quizzes created yet'}
                </p>
              </div>

              {/* Card 4: Assign Quiz */}
              <div 
                className="glass"
                onClick={() => router.push('/assign-quiz')}
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(249, 115, 22, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--warning)',
                  marginBottom: '12px'
                }}>
                  <CheckCircle2 size={22} />
                </div>
                <h4 style={{ fontSize: '1.05rem', marginBottom: '4px', color: 'white' }}>Assign Quiz</h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Assign active tests to students</p>
              </div>

            </div>
          )}

          {/* Student Practice Hub & Visual Analytics Dashboard */}
          {currentUser?.role === 'Student' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Tab Selector Buttons */}
              <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '16px' }}>
                <button 
                  className={activeStudentTab === 'practice' ? 'action-btn' : 'outline-btn'} 
                  onClick={() => {
                    setActiveStudentTab('practice');
                    const token = window.localStorage.getItem('aq_token');
                    if (token) fetchAllQuizzes(token);
                  }}
                  style={{ margin: 0, padding: '10px 24px', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.3s' }}
                >
                  Practice Hub
                </button>
                <button 
                  className={activeStudentTab === 'reports' ? 'action-btn' : 'outline-btn'} 
                  onClick={() => {
                    setActiveStudentTab('reports');
                    const token = window.localStorage.getItem('aq_token');
                    if (token) fetchMyAttempts(token);
                  }}
                  style={{ margin: 0, padding: '10px 24px', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.3s' }}
                >
                  Performance Analytics & Reports
                </button>
              </div>

              {/* TAB 1: PRACTICE HUB */}
              {activeStudentTab === 'practice' && (
                <div className="fade-in" style={{ display: 'grid', gap: '24px' }}>
                  
                  {/* Step 1: Category selection */}
                  {!selectedCategory && (
                    <div>
                      <h3 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '16px', fontWeight: 700 }}>Choose Exam Category</h3>
                      {loadingCategories ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
                          <div className="pulsing-indicator" style={{ width: '32px', height: '32px' }}></div>
                        </div>
                      ) : categories.length === 0 ? (
                        <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                          <p style={{ color: 'var(--text-secondary)' }}>No exam categories available. Seed the DB or wait for Admin to create them.</p>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                          {categories.map(cat => (
                            <div 
                              key={cat._id}
                              className="glass card-hover"
                              onClick={() => router.push(`/exam/${cat._id}`)}
                              style={{ 
                                padding: '30px', 
                                cursor: 'pointer', 
                                transition: 'all 0.3s ease',
                                border: '1px solid rgba(255,255,255,0.06)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px'
                              }}
                            >
                              <h4 style={{ fontSize: '1.3rem', color: 'white', fontWeight: 700 }}>{cat.name}</h4>
                              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.4' }}>{cat.description || 'Access subject practices and full-length simulated mock exams.'}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}

              {/* TAB 2: PERFORMANCE ANALYTICS & REPORTS */}
              {activeStudentTab === 'reports' && (
                <div className="fade-in" style={{ display: 'grid', gap: '32px' }}>
                  
                  {/* SVG Charts Panels */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
                    
                    {/* Heatmap Panel */}
                    <div className="glass" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 style={{ fontSize: '1.15rem', color: 'white', fontWeight: 700 }}>Daily Activity (Past 28 Days)</h4>
                      {(() => {
                        const days = [];
                        const now = new Date();
                        for (let i = 27; i >= 0; i--) {
                          const date = new Date(now);
                          date.setDate(now.getDate() - i);
                          const dateString = date.toDateString();
                          const count = attempts.filter(a => new Date(a.submittedAt).toDateString() === dateString).length;
                          days.push({ date, count });
                        }
                        
                        const heatmapGrid = [];
                        for (let i = 0; i < 4; i++) {
                          heatmapGrid.push(days.slice(i * 7, (i + 1) * 7));
                        }

                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                            <svg width="100%" height="110" viewBox="0 0 220 100" style={{ background: 'rgba(0,0,0,0.15)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.04)' }}>
                              {heatmapGrid.map((week, wIdx) => 
                                week.map((day, dIdx) => {
                                  let fill = 'rgba(255, 255, 255, 0.05)';
                                  if (day.count === 1) fill = 'rgba(168, 85, 247, 0.3)';
                                  else if (day.count === 2) fill = 'rgba(168, 85, 247, 0.6)';
                                  else if (day.count >= 3) fill = 'var(--primary)';

                                  return (
                                    <rect 
                                      key={`${wIdx}-${dIdx}`}
                                      x={dIdx * 28 + 12} 
                                      y={wIdx * 20 + 8} 
                                      width="22" 
                                      height="16" 
                                      rx="3" 
                                      fill={fill}
                                    >
                                      <title>{`${day.date.toLocaleDateString()}: ${day.count} attempts`}</title>
                                    </rect>
                                  )
                                })
                              )}
                              <text x="12" y="94" fill="var(--text-secondary)" fontSize="8" fontFamily="sans-serif">Wk 1</text>
                              <text x="68" y="94" fill="var(--text-secondary)" fontSize="8" fontFamily="sans-serif">Wk 2</text>
                              <text x="124" y="94" fill="var(--text-secondary)" fontSize="8" fontFamily="sans-serif">Wk 3</text>
                              <text x="180" y="94" fill="var(--text-secondary)" fontSize="8" fontFamily="sans-serif">Wk 4</text>
                            </svg>
                            <div style={{ display: 'flex', gap: '12px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px' }}></span> 0</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', background: 'rgba(168, 85, 247, 0.3)', borderRadius: '2px' }}></span> 1</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', background: 'rgba(168, 85, 247, 0.6)', borderRadius: '2px' }}></span> 2</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', background: 'var(--primary)', borderRadius: '2px' }}></span> 3+</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Donut Accuracy Chart */}
                    <div className="glass" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 style={{ fontSize: '1.15rem', color: 'white', fontWeight: 700 }}>Overall Accuracy Breakdown</h4>
                      {(() => {
                        let totalQuestions = 0;
                        let totalCorrect = 0;
                        let totalIncorrect = 0;
                        let totalUnattempted = 0;

                        attempts.forEach(a => {
                          if (a.responses && Array.isArray(a.responses)) {
                            a.responses.forEach((r: any) => {
                              totalQuestions++;
                              if (r.selectedOption === -1) {
                                totalUnattempted++;
                              } else if (r.isCorrect) {
                                totalCorrect++;
                              } else {
                                totalIncorrect++;
                              }
                            });
                          }
                        });

                        const pctCorrect = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
                        const pctIncorrect = totalQuestions > 0 ? Math.round((totalIncorrect / totalQuestions) * 100) : 0;
                        const pctUnattempted = totalQuestions > 0 ? Math.round((totalUnattempted / totalQuestions) * 100) : 0;

                        return (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', alignItems: 'center' }}>
                            <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto' }}>
                              <svg width="100%" height="100%" viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="15.9155" fill="transparent" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
                                
                                {totalQuestions > 0 && (
                                  <>
                                    <circle 
                                      cx="50" 
                                      cy="50" 
                                      r="15.9155" 
                                      fill="transparent" 
                                      stroke="#10b981" 
                                      strokeWidth="6" 
                                      strokeDasharray={`${pctCorrect} ${100 - pctCorrect}`}
                                      strokeDashoffset="25"
                                    />
                                    <circle 
                                      cx="50" 
                                      cy="50" 
                                      r="15.9155" 
                                      fill="transparent" 
                                      stroke="#ef4444" 
                                      strokeWidth="6" 
                                      strokeDasharray={`${pctIncorrect} ${100 - pctIncorrect}`}
                                      strokeDashoffset={25 - pctCorrect}
                                    />
                                    <circle 
                                      cx="50" 
                                      cy="50" 
                                      r="15.9155" 
                                      fill="transparent" 
                                      stroke="#64748b" 
                                      strokeWidth="6" 
                                      strokeDasharray={`${pctUnattempted} ${100 - pctUnattempted}`}
                                      strokeDashoffset={25 - pctCorrect - pctIncorrect}
                                    />
                                  </>
                                )}

                                <text x="50" y="47" textAnchor="middle" fill="white" fontSize="8" fontWeight="bold" fontFamily="sans-serif">
                                  {totalQuestions > 0 ? `${pctCorrect}%` : '0%'}
                                </text>
                                <text x="50" y="56" textAnchor="middle" fill="var(--text-secondary)" fontSize="4" fontFamily="sans-serif">
                                  Correct
                                </text>
                              </svg>
                            </div>
                            
                            <div style={{ display: 'grid', gap: '8px', fontSize: '0.8rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ width: '8px', height: '8px', background: '#10b981', borderRadius: '50%' }}></span>
                                <span>Correct ({pctCorrect}%)</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ width: '8px', height: '8px', background: '#ef4444', borderRadius: '50%' }}></span>
                                <span>Incorrect ({pctIncorrect}%)</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ width: '8px', height: '8px', background: '#64748b', borderRadius: '50%' }}></span>
                                <span>Skipped ({pctUnattempted}%)</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Timeline Line Chart */}
                    <div className="glass" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 style={{ fontSize: '1.15rem', color: 'white', fontWeight: 700 }}>Attempt History (Score %)</h4>
                      {(() => {
                        const timelineData = attempts.slice().reverse().slice(-10).map((a, idx) => {
                          const qCount = a.quiz?.questions?.length || 4;
                          const qMarks = a.quiz?.marks || 4;
                          const maxScore = qCount * qMarks;
                          const percent = maxScore > 0 ? Math.max(0, Math.min(100, Math.round((a.score / maxScore) * 100))) : 0;
                          return { index: idx + 1, score: percent, title: a.quiz?.title || 'Quiz' };
                        });

                        const getLinePath = () => {
                          if (timelineData.length < 2) return '';
                          return timelineData.map((d, i) => {
                            const x = 12 + (i * (78 / (timelineData.length - 1)));
                            const y = 80 - (d.score * 0.55);
                            return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                          }).join(' ');
                        };

                        const getAreaPath = () => {
                          if (timelineData.length < 2) return '';
                          const linePath = getLinePath();
                          const xFirst = 12;
                          const xLast = 90;
                          return `${linePath} L ${xLast} 80 L ${xFirst} 80 Z`;
                        };

                        if (attempts.length === 0) {
                          return <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-secondary)' }}>No exam attempts to track.</div>;
                        }

                        return (
                          <div>
                            <svg width="100%" height="110" viewBox="0 0 100 100" style={{ background: 'rgba(0,0,0,0.15)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.04)' }}>
                              <defs>
                                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.3" />
                                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
                                </linearGradient>
                              </defs>

                              <line x1="12" y1="25" x2="90" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
                              <line x1="12" y1="52.5" x2="90" y2="52.5" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
                              <line x1="12" y1="80" x2="90" y2="80" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />

                              <text x="4" y="27" fill="var(--text-secondary)" fontSize="5" fontFamily="sans-serif">100%</text>
                              <text x="4" y="54" fill="var(--text-secondary)" fontSize="5" fontFamily="sans-serif">50%</text>
                              <text x="4" y="82" fill="var(--text-secondary)" fontSize="5" fontFamily="sans-serif">0%</text>

                              {timelineData.length >= 2 && (
                                <path d={getAreaPath()} fill="url(#areaGrad)" />
                              )}

                              {timelineData.length >= 2 && (
                                <path d={getLinePath()} fill="none" stroke="var(--primary)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                              )}

                              {timelineData.map((d, i) => {
                                const x = 12 + (i * (78 / (timelineData.length - 1 || 1)));
                                const y = 80 - (d.score * 0.55);
                                return (
                                  <g key={i}>
                                    <circle cx={x} cy={y} r="2" fill="var(--secondary)" stroke="white" strokeWidth="0.4" />
                                    <title>{`${d.title}: ${d.score}%`}</title>
                                  </g>
                                )
                              })}
                            </svg>
                          </div>
                        );
                      })()}
                    </div>

                  </div>

                  {/* History of attempts list */}
                  <div className="glass" style={{ padding: "30px" }}>
                    <h3 style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "12px" }}>
                      <Award size={22} color="var(--secondary)" />
                      Detailed Quiz Performance Report
                    </h3>

                    {attempts.length === 0 ? (
                      <div className="glass" style={{ padding: "40px 20px", textAlign: "center", color: "var(--text-secondary)" }}>
                        <Award size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px auto", display: "block", opacity: 0.6 }} />
                        <p style={{ fontSize: "0.95rem" }}>No quiz attempts recorded yet. Enroll in a quiz above to get started!</p>
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                        {attempts.map((attempt) => {
                          const qCount = attempt.quiz?.questions?.length || 0;
                          const qMarks = attempt.quiz?.marks || 4;
                          const maxScore = qCount * qMarks;

                          return (
                            <div key={attempt._id} className="glass" style={{ padding: "20px", background: "rgba(0,0,0,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px", border: "1px solid rgba(255,255,255,0.03)" }}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: 'wrap' }}>
                                  <span className="status-badge success" style={{ fontSize: "0.7rem", padding: "2px 8px" }}>
                                    {attempt.quiz?.topic || "Quiz Topic"}
                                  </span>
                                  {attempt.quiz?.practiceType && (
                                    <span className="logo-badge" style={{ fontSize: "0.65rem", padding: "2px 8px", background: 'rgba(6, 182, 212, 0.12)', color: 'var(--secondary)' }}>
                                      {attempt.quiz.practiceType === 'chapter-practice' ? 'Chapter Practice' :
                                       attempt.quiz.practiceType === 'chapter-pyq' ? 'Chapter PYQ' :
                                       attempt.quiz.practiceType === 'full-practice' ? 'Full Practice' : 'Full PYQ'}
                                    </span>
                                  )}
                                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                    {new Date(attempt.submittedAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <h4 style={{ fontSize: "1.1rem", color: "white" }}>{attempt.quiz?.title || "Quiz Attempt"}</h4>
                              </div>
                              
                              <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
                                <div style={{ textAlign: "center" }}>
                                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Score</div>
                                  <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--accent)" }}>
                                    {attempt.score} <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>/ {maxScore}</span>
                                  </div>
                                </div>
                                
                                <div style={{ textAlign: "center" }}>
                                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Accuracy</div>
                                  <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--secondary)" }}>{attempt.accuracy}%</div>
                                </div>
                                
                                <div style={{ textAlign: "center" }}>
                                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>Time Spent</div>
                                  <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "white" }}>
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

                </div>
              )}

            </div>
          )}



          {/* Parent Report Viewer directly in layout */}
          {currentUser?.role === 'Parent' && (
            <div className="glass" style={{ padding: '20px' }}>
              <h3>Parent Report Viewer</h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>Enter your child's student ID to view their quiz report.</p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <input value={reportStudentId} onChange={e => setReportStudentId(e.target.value)} placeholder="Student ID" style={{ flex: 1, minWidth: '220px' }} />
                <button className="button" onClick={fetchStudentReport}>View Report</button>
              </div>
              {reportMessage && <p style={{ color: 'var(--secondary)', marginTop: '12px' }}>{reportMessage}</p>}
              {studentReport.length > 0 && (
                <div style={{ marginTop: '16px', display: 'grid', gap: '10px' }}>
                  {studentReport.map(attempt => (
                    <div key={attempt._id} style={{ padding: '12px', borderRadius: '14px', background: 'rgba(255,255,255,0.05)' }}>
                      <strong>{attempt.quiz?.title || 'Quiz'}</strong>
                      <div>Score: {attempt.score}, Accuracy: {attempt.accuracy}%</div>
                      <div>Submitted: {new Date(attempt.submittedAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
