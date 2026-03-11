/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldAlert, 
  BookOpen, 
  User, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertTriangle,
  Send,
  LogOut,
  ChevronRight,
  ClipboardList
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number; // Index of the correct option
}

interface Exam {
  id?: number;
  title: string;
  questions: Question[];
}

// --- Components ---

export default function App() {
  const [view, setView] = useState<'landing' | 'examiner' | 'student-entry' | 'exam' | 'result'>('landing');
  const [exams, setExams] = useState<{ id: number; title: string }[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [currentExam, setCurrentExam] = useState<Exam | null>(null);
  const [studentName, setStudentName] = useState('');
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [examStatus, setExamStatus] = useState<'active' | 'submitted' | 'terminated'>('active');
  const [score, setScore] = useState(0);

  // Fetch exams on load
  useEffect(() => {
    fetch('/api/exams')
      .then(res => res.json())
      .then(data => setExams(data));
  }, []);

  const handleStartExam = async (id: number) => {
    const res = await fetch(`/api/exams/${id}`);
    const data = await res.json();
    setCurrentExam(data);
    setView('student-entry');
  };

  const submitExam = useCallback(async (status: 'submitted' | 'terminated') => {
    if (!currentExam) return;

    let finalScore = 0;
    currentExam.questions.forEach(q => {
      if (responses[q.id] === q.correctAnswer) {
        finalScore++;
      }
    });

    setScore(finalScore);
    setExamStatus(status);
    setView('result');

    await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: currentExam.id,
        studentName,
        responses,
        score: finalScore,
        total: currentExam.questions.length,
        status
      })
    });
  }, [currentExam, responses, studentName]);

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#1A1A1A] font-sans selection:bg-emerald-200">
      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <LandingView 
            onExaminer={() => setView('examiner')} 
            onStudent={() => setView('landing')} // Stay here to pick exam
            exams={exams}
            onStartExam={handleStartExam}
          />
        )}

        {view === 'examiner' && (
          <ExaminerView 
            onBack={() => setView('landing')} 
            onExamCreated={(id) => {
              fetch('/api/exams').then(res => res.json()).then(setExams);
              setView('landing');
            }}
          />
        )}

        {view === 'student-entry' && (
          <StudentEntryView 
            onBack={() => setView('landing')}
            onStart={() => setView('exam')}
            name={studentName}
            setName={setStudentName}
          />
        )}

        {view === 'exam' && currentExam && (
          <ExamView 
            exam={currentExam}
            studentName={studentName}
            responses={responses}
            setResponses={setResponses}
            onSubmit={() => submitExam('submitted')}
            onTerminate={() => submitExam('terminated')}
          />
        )}

        {view === 'result' && (
          <ResultView 
            status={examStatus}
            score={score}
            total={currentExam?.questions.length || 0}
            onDone={() => {
              setView('landing');
              setStudentName('');
              setResponses({});
              setCurrentExam(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Sub-Views ---

function LandingView({ onExaminer, exams, onStartExam }: { 
  onExaminer: () => void; 
  exams: { id: number; title: string }[];
  onStartExam: (id: number) => void;
}) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-4xl mx-auto px-6 py-20"
    >
      <header className="mb-16 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-600 text-white mb-6 shadow-lg shadow-emerald-200">
          <ShieldAlert size={32} />
        </div>
        <h1 className="text-5xl font-bold tracking-tight mb-4">SecureExam</h1>
        <p className="text-xl text-stone-500 max-w-xl mx-auto">
          Academic integrity enforcement system for high-stakes online examinations.
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-stone-200 hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-stone-100 rounded-lg text-stone-600">
              <BookOpen size={20} />
            </div>
            <h2 className="text-xl font-semibold">Examiner Portal</h2>
          </div>
          <p className="text-stone-500 mb-8">Create new examinations, set solutions, and receive automated integrity reports.</p>
          <button 
            onClick={onExaminer}
            className="w-full py-4 bg-[#1A1A1A] text-white rounded-xl font-medium hover:bg-stone-800 transition-colors flex items-center justify-center gap-2"
          >
            Access Dashboard <ChevronRight size={18} />
          </button>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-sm border border-stone-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <User size={20} />
            </div>
            <h2 className="text-xl font-semibold">Student Portal</h2>
          </div>
          <div className="space-y-3">
            {exams.length === 0 ? (
              <p className="text-stone-400 italic py-4">No active examinations available.</p>
            ) : (
              exams.map(exam => (
                <button
                  key={exam.id}
                  onClick={() => onStartExam(exam.id)}
                  className="w-full p-4 text-left border border-stone-100 rounded-xl hover:bg-stone-50 hover:border-emerald-200 transition-all group flex items-center justify-between"
                >
                  <span className="font-medium">{exam.title}</span>
                  <ChevronRight size={18} className="text-stone-300 group-hover:text-emerald-500 transition-colors" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ExaminerView({ onBack, onExamCreated }: { onBack: () => void; onExamCreated: (id: number) => void }) {
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([
    { id: '1', text: '', options: ['', '', '', ''], correctAnswer: 0 }
  ]);

  const addQuestion = () => {
    setQuestions([...questions, { 
      id: Math.random().toString(36).substr(2, 9), 
      text: '', 
      options: ['', '', '', ''], 
      correctAnswer: 0 
    }]);
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, field: keyof Question, value: any) => {
    const newQs = [...questions];
    newQs[index] = { ...newQs[index], [field]: value };
    setQuestions(newQs);
  };

  const updateOption = (qIndex: number, oIndex: number, value: string) => {
    const newQs = [...questions];
    newQs[qIndex].options[oIndex] = value;
    setQuestions(newQs);
  };

  const handleSave = async () => {
    if (!title || questions.some(q => !q.text)) {
      alert('Please fill in all fields');
      return;
    }
    const res = await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, questions })
    });
    const data = await res.json();
    onExamCreated(data.id);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="max-w-3xl mx-auto px-6 py-12"
    >
      <div className="flex items-center justify-between mb-12">
        <button onClick={onBack} className="text-stone-500 hover:text-stone-800 flex items-center gap-2">
          <LogOut size={18} className="rotate-180" /> Back
        </button>
        <h2 className="text-2xl font-bold">Create Examination</h2>
        <button 
          onClick={handleSave}
          className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors"
        >
          Publish Exam
        </button>
      </div>

      <div className="space-y-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200">
          <label className="block text-sm font-semibold text-stone-500 uppercase tracking-wider mb-2">Exam Title</label>
          <input 
            type="text" 
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Computer Science Midterm 2024"
            className="w-full text-2xl font-bold border-none focus:ring-0 p-0 placeholder:text-stone-200"
          />
        </div>

        {questions.map((q, qIdx) => (
          <div key={q.id} className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 relative group">
            <button 
              onClick={() => removeQuestion(qIdx)}
              className="absolute top-6 right-6 text-stone-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
            >
              <Trash2 size={20} />
            </button>
            
            <div className="mb-6">
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Question {qIdx + 1}</label>
              <textarea 
                value={q.text}
                onChange={(e) => updateQuestion(qIdx, 'text', e.target.value)}
                placeholder="Enter your question here..."
                className="w-full text-lg border-none focus:ring-0 p-0 resize-none placeholder:text-stone-200"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {q.options.map((opt, oIdx) => (
                <div key={oIdx} className={cn(
                  "flex items-center gap-3 p-3 rounded-xl border transition-all",
                  q.correctAnswer === oIdx ? "border-emerald-500 bg-emerald-50" : "border-stone-100"
                )}>
                  <input 
                    type="radio" 
                    checked={q.correctAnswer === oIdx}
                    onChange={() => updateQuestion(qIdx, 'correctAnswer', oIdx)}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-stone-300"
                  />
                  <input 
                    type="text" 
                    value={opt}
                    onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                    placeholder={`Option ${oIdx + 1}`}
                    className="flex-1 bg-transparent border-none focus:ring-0 p-0 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}

        <button 
          onClick={addQuestion}
          className="w-full py-4 border-2 border-dashed border-stone-200 rounded-2xl text-stone-400 hover:text-stone-600 hover:border-stone-400 hover:bg-stone-50 transition-all flex items-center justify-center gap-2"
        >
          <Plus size={20} /> Add Question
        </button>
      </div>
    </motion.div>
  );
}

function StudentEntryView({ onBack, onStart, name, setName }: { onBack: () => void; onStart: () => void; name: string; setName: (n: string) => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="max-w-md mx-auto px-6 py-24"
    >
      <div className="bg-white p-10 rounded-[2.5rem] shadow-xl border border-stone-100 text-center">
        <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-8">
          <User size={40} />
        </div>
        <h2 className="text-3xl font-bold mb-2">Student Identity</h2>
        <p className="text-stone-500 mb-10">Please enter your full name as registered to begin the examination.</p>
        
        <div className="space-y-6">
          <div className="text-left">
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2 ml-1">Full Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              className="w-full px-6 py-4 bg-stone-50 border border-stone-100 rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
            />
          </div>
          
          <button 
            disabled={!name.trim()}
            onClick={onStart}
            className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Start Examination
          </button>
          
          <button onClick={onBack} className="text-stone-400 hover:text-stone-600 text-sm font-medium">
            Cancel and Return
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function ExamView({ exam, studentName, responses, setResponses, onSubmit, onTerminate }: { 
  exam: Exam; 
  studentName: string; 
  responses: Record<string, number>;
  setResponses: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  onSubmit: () => void;
  onTerminate: () => void;
}) {
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Integrity Enforcement
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        onTerminate();
      }
    };

    const handleBlur = () => {
      onTerminate();
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      onTerminate();
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [onTerminate]);

  const currentQ = exam.questions[currentQIdx];

  return (
    <div className="min-h-screen flex flex-col bg-white" ref={containerRef}>
      {/* Header */}
      <header className="px-8 py-6 border-b border-stone-100 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-emerald-600 text-white rounded-lg">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h3 className="font-bold text-lg leading-none mb-1">{exam.title}</h3>
            <p className="text-xs text-stone-400 font-medium uppercase tracking-wider">Student: {studentName}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-full text-sm font-bold animate-pulse">
            <AlertTriangle size={16} /> SECURE MODE ACTIVE
          </div>
          <button 
            onClick={onSubmit}
            className="px-6 py-2 bg-[#1A1A1A] text-white rounded-lg font-bold hover:bg-stone-800 transition-colors flex items-center gap-2"
          >
            Submit <Send size={16} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl mx-auto w-full px-8 py-16">
        <div className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-bold text-stone-400 uppercase tracking-widest">Question {currentQIdx + 1} of {exam.questions.length}</span>
            <div className="flex gap-1">
              {exam.questions.map((_, i) => (
                <div 
                  key={i} 
                  className={cn(
                    "h-1.5 w-8 rounded-full transition-all",
                    i === currentQIdx ? "bg-emerald-600" : responses[exam.questions[i].id] !== undefined ? "bg-emerald-200" : "bg-stone-100"
                  )}
                />
              ))}
            </div>
          </div>
          <h2 className="text-3xl font-bold leading-tight text-stone-800">{currentQ.text}</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 mb-12">
          {currentQ.options.map((opt, idx) => (
            <button
              key={idx}
              onClick={() => setResponses({ ...responses, [currentQ.id]: idx })}
              className={cn(
                "group flex items-center justify-between p-6 rounded-2xl border-2 text-left transition-all",
                responses[currentQ.id] === idx 
                  ? "border-emerald-600 bg-emerald-50" 
                  : "border-stone-100 hover:border-stone-200 hover:bg-stone-50"
              )}
            >
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-sm",
                  responses[currentQ.id] === idx 
                    ? "border-emerald-600 bg-emerald-600 text-white" 
                    : "border-stone-200 text-stone-400 group-hover:border-stone-300"
                )}>
                  {String.fromCharCode(65 + idx)}
                </div>
                <span className={cn(
                  "text-lg font-medium",
                  responses[currentQ.id] === idx ? "text-emerald-900" : "text-stone-600"
                )}>{opt}</span>
              </div>
              {responses[currentQ.id] === idx && <CheckCircle2 className="text-emerald-600" />}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <button 
            disabled={currentQIdx === 0}
            onClick={() => setCurrentQIdx(currentQIdx - 1)}
            className="px-8 py-4 text-stone-400 font-bold hover:text-stone-800 disabled:opacity-0 transition-all"
          >
            Previous Question
          </button>
          
          {currentQIdx < exam.questions.length - 1 ? (
            <button 
              onClick={() => setCurrentQIdx(currentQIdx + 1)}
              className="px-10 py-4 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all"
            >
              Next Question
            </button>
          ) : (
            <button 
              onClick={onSubmit}
              className="px-10 py-4 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all"
            >
              Finish Exam
            </button>
          )}
        </div>
      </main>

      {/* Integrity Warning Overlay */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 bg-stone-900 text-white rounded-full text-xs font-bold tracking-widest uppercase flex items-center gap-3 shadow-2xl">
        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
        Integrity Monitoring Active: DO NOT SWITCH TABS OR MINIMIZE
      </div>
    </div>
  );
}

function ResultView({ status, score, total, onDone }: { status: 'submitted' | 'terminated'; score: number; total: number; onDone: () => void }) {
  const percentage = Math.round((score / total) * 100);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto px-6 py-24"
    >
      <div className="bg-white p-10 rounded-[2.5rem] shadow-xl border border-stone-100 text-center overflow-hidden relative">
        {status === 'terminated' && (
          <div className="absolute top-0 left-0 w-full h-2 bg-red-500" />
        )}
        
        <div className={cn(
          "w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8",
          status === 'terminated' ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
        )}>
          {status === 'terminated' ? <ShieldAlert size={48} /> : <CheckCircle2 size={48} />}
        </div>

        <h2 className="text-3xl font-bold mb-2">
          {status === 'terminated' ? "Exam Terminated" : "Exam Submitted"}
        </h2>
        
        <p className="text-stone-500 mb-10">
          {status === 'terminated' 
            ? "Your session was automatically terminated due to a security violation (tab switching or exit attempt)." 
            : "Your responses have been securely recorded and evaluated."}
        </p>

        <div className="bg-stone-50 rounded-3xl p-8 mb-10">
          <div className="text-sm font-bold text-stone-400 uppercase tracking-widest mb-2">Your Score</div>
          <div className="text-6xl font-black text-stone-800 mb-1">{score}<span className="text-2xl text-stone-300">/{total}</span></div>
          <div className="text-lg font-bold text-emerald-600">{percentage}%</div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-stone-50 rounded-2xl text-left">
            <ClipboardList className="text-stone-400" size={20} />
            <div>
              <div className="text-xs font-bold text-stone-400 uppercase">Report Status</div>
              <div className="text-sm font-semibold">Sent to Examiner</div>
            </div>
          </div>
          
          <button 
            onClick={onDone}
            className="w-full py-5 bg-[#1A1A1A] text-white rounded-2xl font-bold hover:bg-stone-800 transition-all"
          >
            Return to Home
          </button>
        </div>
      </div>
    </motion.div>
  );
}
