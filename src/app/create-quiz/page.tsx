"use client";
import React, { useState, useEffect } from "react";
import { 
  Sparkles, 
  Plus, 
  Trash2, 
  ArrowLeft, 
  BookOpen, 
  Clock, 
  Check,
  Upload 
} from "lucide-react";

import { getBackendUrl } from "../../lib/config";

const backendUrl = getBackendUrl();

export default function CreateQuizPage() {
  const [quizTitle, setQuizTitle] = useState('');
  const [quizTopic, setQuizTopic] = useState('');
  const [quizDuration, setQuizDuration] = useState('10');
  const [quizMarks, setQuizMarks] = useState('4');
  const [quizNegativeMarks, setQuizNegativeMarks] = useState('1');
  const [reportMessage, setReportMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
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

  // Categories & Subjects states
  const [categories, setCategories] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [practiceType, setPracticeType] = useState('chapter-practice');
  const [chapter, setChapter] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [showNewSubjectInput, setShowNewSubjectInput] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) return;
    
    // Fetch categories
    fetch(`${backendUrl}/api/v1/categories`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          setCategories(res.data || []);
          if (res.data && res.data.length > 0) {
            setSelectedCategory(res.data[0]._id);
          }
        }
      })
      .catch(err => console.error("Error fetching categories", err));
  }, []);

  useEffect(() => {
    const token = window.localStorage.getItem('aq_token');
    if (!token || !selectedCategory) return;

    // Fetch subjects under selected category
    fetch(`${backendUrl}/api/v1/subjects?category=${selectedCategory}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          setSubjects(res.data || []);
          if (res.data && res.data.length > 0) {
            setSelectedSubject(res.data[0]._id);
            setShowNewSubjectInput(false);
          } else {
            setSelectedSubject('');
            setShowNewSubjectInput(true);
          }
        }
      })
      .catch(err => console.error("Error fetching subjects", err));
  }, [selectedCategory]);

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

  const downloadCSVSample = () => {
    const csvContent = 
      "text,optionA,optionB,optionC,optionD,correctAnswer,explanation,difficulty,subtopic,expectedTime\n" +
      "\"What is the unit of force in SI system?\",\"Newton\",\"Joule\",\"Pascal\",\"Watt\",0,\"Newton is the SI unit of force (F = ma).\",\"Easy\",\"Units & Dimensions\",45\n" +
      "\"Which of the following is a vector quantity?\",\"Speed\",\"Distance\",\"Mass\",\"Velocity\",3,\"Velocity has both magnitude and direction, making it a vector.\",\"Easy\",\"Kinematics\",30\n";
      
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "aquiz_import_sample.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCSVImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) return;

        const lines = text.split(/\r?\n/);
        if (lines.length <= 1) {
          setIsSuccess(false);
          setReportMessage("CSV file is empty or only contains headers.");
          return;
        }

        const newQuestions: any[] = [];
        
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;

          // Simple CSV line parser that handles quoted strings
          const values: string[] = [];
          let currentVal = '';
          let inQuotes = false;
          
          for (let c = 0; c < line.length; c++) {
            const char = line[c];
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              values.push(currentVal.trim().replace(/^"|"$/g, ''));
              currentVal = '';
            } else {
              currentVal += char;
            }
          }
          values.push(currentVal.trim().replace(/^"|"$/g, ''));

          if (values.length < 6) {
            console.warn(`Skipping invalid line ${i + 1}: ${line}`);
            continue;
          }

          const qText = values[0];
          const options = [values[1], values[2], values[3], values[4]];
          const correctAns = parseInt(values[5]);
          const explanation = values[6] || '';
          const difficulty = values[7] || 'Medium';
          const subtopic = values[8] || '';
          const expectedTime = parseInt(values[9]) || 60;

          if (!qText || isNaN(correctAns) || correctAns < 0 || correctAns > 3) {
            console.warn(`Skipping invalid values at line ${i + 1}`);
            continue;
          }

          newQuestions.push({
            text: qText,
            options,
            correctAnswer: correctAns,
            explanation,
            difficulty: ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Medium',
            topic: quizTopic,
            subtopic,
            expectedTime,
            aiInsights: { commonMistake: '', shortcut: '', rootCause: '' }
          });
        }

        if (newQuestions.length > 0) {
          const isFirstEmpty = quizQuestions.length === 1 && !quizQuestions[0].text && quizQuestions[0].options.every((o: string) => !o);
          
          if (isFirstEmpty) {
            setQuizQuestions(newQuestions);
          } else {
            setQuizQuestions([...quizQuestions, ...newQuestions]);
          }
          setIsSuccess(true);
          setReportMessage(`Successfully imported ${newQuestions.length} questions from CSV!`);
        } else {
          setIsSuccess(false);
          setReportMessage("Could not find any valid questions in the CSV file.");
        }
      } catch (err) {
        console.error("Error reading CSV", err);
        setIsSuccess(false);
        setReportMessage("Failed to parse CSV file. Ensure it is in the correct format.");
      }
    };
    reader.readAsText(file);
  };

  const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const token = window.localStorage.getItem('aq_token');
    if (!token) {
      setPdfError("Session expired. Please log in again.");
      return;
    }

    setPdfLoading(true);
    setPdfError("");
    setReportMessage("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${backendUrl}/api/v1/quizzes/generate-pdf`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const result = await response.json();
      if (response.ok && result.success) {
        const newQuestions = result.data;
        if (newQuestions && newQuestions.length > 0) {
          const isFirstEmpty = quizQuestions.length === 1 && !quizQuestions[0].text && quizQuestions[0].options.every((o: string) => !o);
          
          if (isFirstEmpty) {
            setQuizQuestions(newQuestions);
          } else {
            setQuizQuestions([...quizQuestions, ...newQuestions]);
          }
          setIsSuccess(true);
          setReportMessage(`Successfully generated ${newQuestions.length} questions from PDF using Gemini AI!`);
        } else {
          setPdfError("No questions could be generated from the PDF.");
        }
      } else {
        setPdfError(result.message || "Failed to generate quiz from PDF.");
      }
    } catch (err: any) {
      console.error("Error generating quiz from PDF", err);
      setPdfError(err.message || "Network error. Failed to generate quiz.");
    } finally {
      setPdfLoading(false);
    }
  };

  const createQuizAccount = async () => {
    const token = window.localStorage.getItem('aq_token');
    if (!token) {
      setReportMessage('Session expired. Please log in again.');
      return;
    }

    if (!quizTitle || quizTitle.trim() === '') {
      setReportMessage('Please provide a quiz title.');
      return;
    }

    if (!selectedCategory) {
      setReportMessage('Please select an exam category.');
      return;
    }

    try {
      let subjectId = selectedSubject;
      let activeSubName = '';

      if (showNewSubjectInput) {
        if (!newSubjectName || newSubjectName.trim() === '') {
          setReportMessage('Please enter a subject name.');
          return;
        }

        // Create subject first
        const subResp = await fetch(`${backendUrl}/api/v1/subjects`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newSubjectName.trim(), categoryId: selectedCategory })
        });
        const subRes = await subResp.json();
        if (!subResp.ok) {
          throw new Error(subRes.message || 'Failed to create subject');
        }
        subjectId = subRes.data._id;
        activeSubName = subRes.data.name;
      } else {
        if (!subjectId) {
          setReportMessage('Please select or create a subject.');
          return;
        }
        const activeSub = subjects.find(s => s._id === subjectId);
        activeSubName = activeSub ? activeSub.name : 'General';
      }

      const activeTopic = activeSubName;

      const formattedQuestions = quizQuestions.map(q => ({
        ...q,
        topic: q.topic || activeTopic,
        category: selectedCategory,
        subject: subjectId,
        chapter: practiceType.startsWith('chapter') ? chapter : ''
      }));

      const response = await fetch(`${backendUrl}/api/v1/quizzes`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: quizTitle,
          topic: activeTopic,
          duration: Number(quizDuration),
          marks: Number(quizMarks),
          negativeMarks: Number(quizNegativeMarks),
          category: selectedCategory,
          subject: subjectId,
          practiceType,
          chapter: practiceType.startsWith('chapter') ? chapter : '',
          questions: formattedQuestions
        })
      });
      const result = await response.json();
      if (response.ok) {
        setIsSuccess(true);
        setReportMessage(`Quiz "${result.data.title}" created successfully! Closing window...`);
        setTimeout(() => {
          window.close();
        }, 1500);
      } else {
        setReportMessage(result.message || 'Create quiz failed');
      }
    } catch (error: any) {
      setReportMessage(error.message || 'Create quiz failed');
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
        opacity: 0.15,
        background: 'radial-gradient(circle, #a855f7 0%, transparent 70%)',
        top: '-10%',
        left: '-10%'
      }}></div>

      <div style={{ maxWidth: "900px", margin: "0 auto", position: "relative", zIndex: 1 }}>
        
        {/* Header bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", marginBottom: "8px" }}>
              <BookOpen size={16} color="#06b6d4" />
              <span style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>AQuiz Creator Portal</span>
            </div>
            <h1 style={{
              fontSize: "2.4rem",
              fontWeight: 800,
              fontFamily: "'Outfit', sans-serif",
              background: "linear-gradient(135deg, #ffffff 10%, #c084fc 90%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>Register & Create Custom Quiz</h1>
          </div>
          
          <button 
            onClick={() => window.close()} 
            className="outline-btn"
            style={{ display: "flex", alignItems: "center", gap: "8px" }}
          >
            <ArrowLeft size={16} />
            <span>Close Window</span>
          </button>
        </div>

        {/* Form panel container */}
        <div className="glass" style={{ padding: "30px", display: "grid", gap: "24px", marginBottom: "30px" }}>
          
          {/* Section 1: Quiz Settings */}
          <div>
            <h3 style={{ fontSize: "1.2rem", color: "white", marginBottom: "16px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "8px" }}>
              1. Quiz Metadata
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Quiz Title</label>
                <input value={quizTitle} onChange={e => setQuizTitle(e.target.value)} placeholder="e.g. Kinematics Chapter Practice" />
              </div>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Exam Category</label>
                <select
                  value={selectedCategory}
                  onChange={e => setSelectedCategory(e.target.value)}
                  style={{ background: '#0e0b16', border: '1px solid rgba(255,255,255,0.08)', color: 'white', padding: '10px', borderRadius: '8px', outline: 'none' }}
                >
                  {categories.length === 0 && <option value="">Loading categories...</option>}
                  {categories.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
              <div style={{ display: 'grid', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Subject</label>
                  <label style={{ fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <input 
                      type="checkbox" 
                      checked={showNewSubjectInput} 
                      onChange={e => setShowNewSubjectInput(e.target.checked)} 
                      style={{ cursor: 'pointer' }}
                    />
                    Create New Subject
                  </label>
                </div>
                {showNewSubjectInput ? (
                  <input 
                    value={newSubjectName} 
                    onChange={e => setNewSubjectName(e.target.value)} 
                    placeholder="e.g. Inorganic Chemistry" 
                  />
                ) : (
                  <select
                    value={selectedSubject}
                    onChange={e => setSelectedSubject(e.target.value)}
                    style={{ background: '#0e0b16', border: '1px solid rgba(255,255,255,0.08)', color: 'white', padding: '10px', borderRadius: '8px', outline: 'none' }}
                  >
                    {subjects.length === 0 && <option value="">No subjects found. Check "Create New Subject"</option>}
                    {subjects.map(s => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Practice Mode</label>
                <select
                  value={practiceType}
                  onChange={e => setPracticeType(e.target.value)}
                  style={{ background: '#0e0b16', border: '1px solid rgba(255,255,255,0.08)', color: 'white', padding: '10px', borderRadius: '8px', outline: 'none' }}
                >
                  <option value="chapter-practice">Chapter-wise Practice</option>
                  <option value="chapter-pyq">Chapter-wise PYQ Practice</option>
                  <option value="full-practice">Full Length Practice</option>
                  <option value="full-pyq">Full Length PYQ Practice</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '16px' }}>
              <div style={{ display: 'grid', gap: '6px', gridColumn: practiceType.startsWith('chapter') ? 'span 1' : 'span 2' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Duration (minutes)</label>
                <input value={quizDuration} type="number" onChange={e => setQuizDuration(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Marks per Question</label>
                <input value={quizMarks} type="number" onChange={e => setQuizMarks(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Negative Marking</label>
                <input value={quizNegativeMarks} type="number" onChange={e => setQuizNegativeMarks(e.target.value)} />
              </div>
              {practiceType.startsWith('chapter') && (
                <div style={{ display: 'grid', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Chapter Name</label>
                  <input value={chapter} onChange={e => setChapter(e.target.value)} placeholder="e.g. Kinematics" />
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Questions list */}
          <div>
            <h3 style={{ fontSize: "1.2rem", color: "white", marginBottom: "16px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "8px" }}>
              2. Questions Builder ({quizQuestions.length})
            </h3>
            
            <div style={{ display: 'grid', gap: '20px' }}>
              {quizQuestions.map((q, idx) => (
                <div key={idx} className="glass" style={{ padding: '20px', display: 'grid', gap: '14px', background: 'rgba(0,0,0,0.2)' }}>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, color: 'var(--secondary)' }}>Question #{idx + 1}</span>
                    {quizQuestions.length > 1 && (
                      <button 
                        className="outline-btn" 
                        style={{ padding: '4px 10px', fontSize: '0.75rem', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)' }} 
                        onClick={() => removeQuestionField(idx)}
                      >
                        <Trash2 size={12} style={{ marginRight: '4px', display: 'inline' }} />
                        Remove
                      </button>
                    )}
                  </div>
                  
                  <div style={{ display: 'grid', gap: '6px' }}>
                    <label style={{ fontSize: '0.8rem' }}>Question Statement</label>
                    <textarea 
                      value={q.text} 
                      onChange={e => handleQuestionChange(idx, 'text', e.target.value)} 
                      placeholder="Type your question statement here..." 
                      rows={2} 
                      style={{ 
                        background: 'rgba(255,255,255,0.03)', 
                        border: '1px solid rgba(255,255,255,0.08)', 
                        color: 'white', 
                        borderRadius: '8px', 
                        padding: '10px', 
                        outline: 'none',
                        fontFamily: 'inherit'
                      }} 
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Option A</label>
                      <input value={q.options[0]} onChange={e => handleQuestionChange(idx, 'options.0', e.target.value)} placeholder="Option A" />
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Option B</label>
                      <input value={q.options[1]} onChange={e => handleQuestionChange(idx, 'options.1', e.target.value)} placeholder="Option B" />
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Option C</label>
                      <input value={q.options[2]} onChange={e => handleQuestionChange(idx, 'options.2', e.target.value)} placeholder="Option C" />
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Option D</label>
                      <input value={q.options[3]} onChange={e => handleQuestionChange(idx, 'options.3', e.target.value)} placeholder="Option D" />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Correct Answer</label>
                      <select 
                        value={q.correctAnswer} 
                        onChange={e => handleQuestionChange(idx, 'correctAnswer', Number(e.target.value))} 
                        style={{ background: '#0e0b16', border: '1px solid rgba(255,255,255,0.08)', color: 'white', padding: '8px', borderRadius: '8px', outline: 'none' }}
                      >
                        <option value={0}>Option A</option>
                        <option value={1}>Option B</option>
                        <option value={2}>Option C</option>
                        <option value={3}>Option D</option>
                      </select>
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Difficulty</label>
                      <select 
                        value={q.difficulty} 
                        onChange={e => handleQuestionChange(idx, 'difficulty', e.target.value)} 
                        style={{ background: '#0e0b16', border: '1px solid rgba(255,255,255,0.08)', color: 'white', padding: '8px', borderRadius: '8px', outline: 'none' }}
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Expected Time (seconds)</label>
                      <input type="number" value={q.expectedTime} onChange={e => handleQuestionChange(idx, 'expectedTime', Number(e.target.value))} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Subtopic</label>
                      <input value={q.subtopic} onChange={e => handleQuestionChange(idx, 'subtopic', e.target.value)} placeholder="e.g. Free Body Diagrams" />
                    </div>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Step-by-step Explanation</label>
                      <input value={q.explanation} onChange={e => handleQuestionChange(idx, 'explanation', e.target.value)} placeholder="Explain the resolution path..." />
                    </div>
                  </div>

                  <div style={{ borderTop: '1px dashed rgba(255,255,255,0.05)', paddingTop: '10px', display: 'grid', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>AI Insights Assistance</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div style={{ display: 'grid', gap: '4px' }}>
                        <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Common Mistake Trap</label>
                        <input value={q.aiInsights.commonMistake} onChange={e => handleQuestionChange(idx, 'aiInsights.commonMistake', e.target.value)} placeholder="What do students mix up?" />
                      </div>
                      <div style={{ display: 'grid', gap: '4px' }}>
                        <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Shortcut Tip</label>
                        <input value={q.aiInsights.shortcut} onChange={e => handleQuestionChange(idx, 'aiInsights.shortcut', e.target.value)} placeholder="Formula shortcut..." />
                      </div>
                      <div style={{ display: 'grid', gap: '4px' }}>
                        <label style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Core Root Cause</label>
                        <input value={q.aiInsights.rootCause} onChange={e => handleQuestionChange(idx, 'aiInsights.rootCause', e.target.value)} placeholder="Core knowledge gap..." />
                      </div>
                    </div>
                  </div>

                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: "12px", marginTop: "16px", flexWrap: "wrap", alignItems: "center" }}>
              <button 
                type="button"
                className="outline-btn" 
                style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}
                onClick={addQuestionField}
              >
                <Plus size={16} />
                <span>Add Question</span>
              </button>

              <label 
                className="outline-btn" 
                style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', borderColor: 'var(--secondary)', color: 'var(--secondary)', margin: 0 }}
              >
                <Upload size={16} />
                <span>Import CSV Quiz</span>
                <input 
                  type="file" 
                  accept=".csv" 
                  onChange={handleCSVImport} 
                  style={{ display: 'none' }} 
                />
              </label>

              <button
                type="button"
                className="outline-btn"
                style={{ fontSize: '0.75rem', borderColor: 'rgba(255,255,255,0.1)', color: 'var(--text-muted)', margin: 0 }}
                onClick={downloadCSVSample}
              >
                Download CSV Template
              </button>

              {/* Generate Quiz from PDF Button */}
              <label 
                className="outline-btn" 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '6px', 
                  cursor: pdfLoading ? 'not-allowed' : 'pointer', 
                  borderColor: '#a855f7', 
                  color: '#a855f7', 
                  background: pdfLoading ? 'rgba(168, 85, 247, 0.05)' : 'transparent',
                  margin: 0 
                }}
              >
                <Sparkles size={16} />
                <span>{pdfLoading ? "Generating Quiz with AI..." : "Generate from PDF (AI)"}</span>
                {!pdfLoading && (
                  <input 
                    type="file" 
                    accept=".pdf" 
                    onChange={handlePDFUpload} 
                    style={{ display: 'none' }} 
                  />
                )}
              </label>
            </div>

            {pdfError && (
              <p style={{ color: "#ef4444", fontWeight: 600, fontSize: "0.85rem", marginTop: "12px", border: "1px solid rgba(239, 68, 68, 0.2)", padding: "8px 12px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.05)" }}>
                {pdfError}
              </p>
            )}
          </div>

        </div>

        {/* Action Button & Messages */}
        <div style={{ display: "flex", alignItems: "center", gap: "20px", justifyContent: "flex-end" }}>
          {reportMessage && (
            <p style={{ 
              color: isSuccess ? "var(--accent)" : "var(--secondary)", 
              fontWeight: 600,
              fontSize: "0.95rem"
            }}>{reportMessage}</p>
          )}
          
          <button 
            className="action-btn" 
            onClick={createQuizAccount}
            style={{ 
              padding: "12px 28px", 
              fontSize: "1rem", 
              background: "linear-gradient(135deg, var(--primary), var(--secondary))" 
            }}
          >
            Register & Publish Quiz
          </button>
        </div>

      </div>
    </div>
  );
}
