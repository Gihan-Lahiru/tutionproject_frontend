import { useState, useEffect } from 'react'
import api from '../../api/axios'
import { toast } from 'react-toastify'
import {
  Plus, Sparkles, ChevronDown, ChevronUp, Trash2,
  CheckSquare, Square, Users, KeyRound, Eye, EyeOff,
  BookOpen, Clock, BarChart2, X, Check, Upload, Loader2,
} from 'lucide-react'

// ─── helpers ────────────────────────────────────────────────────────────────

const createEmptyOption = (isCorrect = false) => ({ label: '', isCorrect })
const createEmptyQuestion = () => ({
  prompt: '',
  questionType: 'single_choice',
  marks: 1,
  explanation: '',
  options: [
    createEmptyOption(true),
    createEmptyOption(false),
    createEmptyOption(false),
    createEmptyOption(false),
  ],
})

const initForm = () => ({
  title: '',
  classId: '',
  durationMinutes: 15,
  maxAttempts: 1,
  releaseAnswersAfterSubmit: true,
  questions: [createEmptyQuestion()],
})

// Simple client-side MCQ text parser (matches LMS behaviour)
function parseQuestionsFromText(raw) {
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean)
  const questions = []
  let current = null

  const finalize = () => {
    if (current && current.prompt && current.options.length >= 2) {
      questions.push(current)
    }
    current = null
  }

  for (const line of lines) {
    // Detect question line: starts with number+dot/paren or is not an option line
    const qMatch = line.match(/^(\d+)[.)]\s+(.+)/)
    if (qMatch) {
      finalize()
      current = { prompt: qMatch[2], questionType: 'single_choice', marks: 1, explanation: '', options: [] }
      continue
    }
    // Detect option line: A) / a) / *A) (asterisk = correct)
    const optMatch = line.match(/^(\*?)([A-Da-d])[.)]\s+(.+)/)
    if (optMatch && current) {
      current.options.push({ label: optMatch[3], isCorrect: optMatch[1] === '*' })
      continue
    }
    // Answer line: Answer: B
    const ansMatch = line.match(/^[Aa]nswer:\s*([A-Da-d])/i)
    if (ansMatch && current) {
      const idx = ansMatch[1].toLowerCase().charCodeAt(0) - 97
      current.options = current.options.map((o, i) => ({ ...o, isCorrect: i === idx }))
    }
  }
  finalize()
  return questions
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function QuizCard({ quiz, onViewAttempts, onEditKey, onToggleRelease, onDelete }) {
  const statusColor = quiz.isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-slate-900 text-sm truncate">{quiz.title}</h3>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <BookOpen className="w-3 h-3" />
            {quiz.class?.name || quiz.className || 'All Classes'}
          </p>
        </div>
        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${statusColor}`}>
          {quiz.isPublished ? 'Published' : 'Draft'}
        </span>
      </div>

      <div className="flex gap-4 text-xs text-slate-500 mb-4">
        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{quiz.durationMinutes} min</span>
        <span className="flex items-center gap-1"><CheckSquare className="w-3 h-3" />{quiz.questions?.length ?? quiz.questionCount ?? 0} Qs</span>
        <span className="flex items-center gap-1"><BarChart2 className="w-3 h-3" />{quiz.totalMarks ?? '-'} marks</span>
        <span className="flex items-center gap-1"><Users className="w-3 h-3" />{quiz.attemptCount ?? 0} attempts</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onViewAttempts(quiz)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors cursor-pointer"
        >
          <Users className="w-3.5 h-3.5" /> Attempts
        </button>
        <button
          onClick={() => onEditKey(quiz)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" /> Answer Key
        </button>
        <button
          onClick={() => onToggleRelease(quiz)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            quiz.releaseAnswersAfterSubmit
              ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-500'
          }`}
        >
          {quiz.releaseAnswersAfterSubmit ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          {quiz.releaseAnswersAfterSubmit ? 'Answers On' : 'Answers Off'}
        </button>
        <button
          onClick={() => onDelete(quiz)}
          className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

function QuestionBlock({ q, idx, onChange, onRemove, totalQ }) {
  const toggleType = (type) => {
    if (type === 'single_choice') {
      const firstCorrect = Math.max(0, q.options.findIndex((o) => o.isCorrect))
      onChange({ ...q, questionType: type, options: q.options.map((o, i) => ({ ...o, isCorrect: i === firstCorrect })) })
    } else {
      onChange({ ...q, questionType: type })
    }
  }

  const toggleCorrect = (oIdx) => {
    if (q.questionType === 'single_choice') {
      onChange({ ...q, options: q.options.map((o, i) => ({ ...o, isCorrect: i === oIdx })) })
    } else {
      onChange({ ...q, options: q.options.map((o, i) => i === oIdx ? { ...o, isCorrect: !o.isCorrect } : o) })
    }
  }

  const updateOption = (oIdx, label) => {
    onChange({ ...q, options: q.options.map((o, i) => i === oIdx ? { ...o, label } : o) })
  }

  const addOption = () => {
    if (q.options.length >= 6) return
    onChange({ ...q, options: [...q.options, createEmptyOption(false)] })
  }

  const removeOption = (oIdx) => {
    if (q.options.length <= 2) return
    const next = q.options.filter((_, i) => i !== oIdx)
    // Ensure at least one correct for single choice
    if (q.questionType === 'single_choice' && !next.some((o) => o.isCorrect)) {
      next[0].isCorrect = true
    }
    onChange({ ...q, options: next })
  }

  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
          Q{idx + 1}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => toggleType('single_choice')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${q.questionType === 'single_choice' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
          >
            Single
          </button>
          <button
            type="button"
            onClick={() => toggleType('multiple_choice')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${q.questionType === 'multiple_choice' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
          >
            Multiple
          </button>
          <input
            type="number"
            min={1}
            max={100}
            value={q.marks}
            onChange={(e) => onChange({ ...q, marks: Number(e.target.value) })}
            className="w-14 text-center text-xs border border-slate-200 rounded-lg bg-white py-1 font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
            title="Marks"
          />
          {totalQ > 1 && (
            <button type="button" onClick={onRemove} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-500 border border-rose-200 cursor-pointer transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <textarea
        value={q.prompt}
        onChange={(e) => onChange({ ...q, prompt: e.target.value })}
        placeholder="Question text..."
        rows={2}
        className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
      />

      <div className="space-y-2 mb-2">
        {q.options.map((opt, oIdx) => (
          <div key={oIdx} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleCorrect(oIdx)}
              className={`shrink-0 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors cursor-pointer ${opt.isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-transparent'}`}
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <input
              value={opt.label}
              onChange={(e) => updateOption(oIdx, e.target.value)}
              placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
              className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {q.options.length > 2 && (
              <button type="button" onClick={() => removeOption(oIdx)} className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        {q.options.length < 6 && (
          <button type="button" onClick={addOption} className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer">
            + Add option
          </button>
        )}
        <input
          value={q.explanation}
          onChange={(e) => onChange({ ...q, explanation: e.target.value })}
          placeholder="Explanation (optional)"
          className="ml-auto text-xs border border-slate-200 rounded-xl px-3 py-1.5 bg-white w-56 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600"
        />
      </div>
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Quizzes() {
  const [loading, setLoading] = useState(true)
  const [quizzes, setQuizzes] = useState([])
  const [classes, setClasses] = useState([])
  const [showBuilder, setShowBuilder] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState(initForm())

  // Import / AI pane
  const [showImport, setShowImport] = useState(false)
  const [importTab, setImportTab] = useState('text') // 'text' | 'ai'
  const [importText, setImportText] = useState('')
  const [parsedPreview, setParsedPreview] = useState([])
  const [aiText, setAiText] = useState('')
  const [aiFile, setAiFile] = useState(null)
  const [aiCount, setAiCount] = useState(5)
  const [aiType, setAiType] = useState('mixed')
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiPreview, setAiPreview] = useState([])

  // Attempts viewer
  const [attemptsQuiz, setAttemptsQuiz] = useState(null)
  const [attempts, setAttempts] = useState([])

  // Answer key editor
  const [keyQuiz, setKeyQuiz] = useState(null)
  const [savingKey, setSavingKey] = useState(false)

  // ── data loading ──────────────────────────────────────────────────────────

  const load = async () => {
    setLoading(true)
    try {
      const [qRes, cRes] = await Promise.all([
        api.get('/quizzes').catch(() => ({ data: [] })),
        api.get('/classes').catch(() => ({ data: [] })),
      ])
      const qList = Array.isArray(qRes.data) ? qRes.data : (qRes.data?.quizzes || [])
      const cList = Array.isArray(cRes.data) ? cRes.data : (cRes.data?.classes || [])
      setQuizzes(qList)
      setClasses(cList)
      if (cList.length && !form.classId) {
        setForm((p) => ({ ...p, classId: cList[0].id }))
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  // ── quiz CRUD ─────────────────────────────────────────────────────────────

  const handleSubmit = async (e) => {
    e.preventDefault()
    // Validate
    for (let i = 0; i < form.questions.length; i++) {
      const q = form.questions[i]
      const filled = q.options.filter((o) => o.label.trim())
      if (!q.prompt.trim()) { toast.error(`Question ${i + 1} needs a question text`); return }
      if (filled.length < 2) { toast.error(`Question ${i + 1} needs at least 2 options`); return }
      const correct = filled.filter((o) => o.isCorrect).length
      if (q.questionType === 'single_choice' && correct !== 1) { toast.error(`Question ${i + 1} needs exactly 1 correct option`); return }
      if (q.questionType === 'multiple_choice' && correct < 1) { toast.error(`Question ${i + 1} needs at least 1 correct option`); return }
    }

    setSubmitting(true)
    try {
      await api.post('/quizzes', {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        maxAttempts: Number(form.maxAttempts),
        isPublished: true,
        questions: form.questions.map((q) => ({
          prompt: q.prompt,
          questionType: q.questionType,
          marks: Number(q.marks) || 1,
          explanation: q.explanation,
          options: q.options.filter((o) => o.label.trim()),
        })),
      })
      toast.success('Quiz published!')
      setShowBuilder(false)
      setForm(initForm())
      load()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create quiz')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleRelease = async (quiz) => {
    try {
      await api.patch(`/quizzes/${quiz.id}`, {
        releaseAnswersAfterSubmit: !quiz.releaseAnswersAfterSubmit,
      })
      load()
    } catch {
      toast.error('Failed to update')
    }
  }

  const handleDelete = async (quiz) => {
    if (!window.confirm(`Delete quiz "${quiz.title}"?`)) return
    try {
      await api.delete(`/quizzes/${quiz.id}`)
      toast.success('Quiz deleted')
      load()
    } catch {
      toast.error('Failed to delete quiz')
    }
  }

  // ── attempts ──────────────────────────────────────────────────────────────

  const viewAttempts = async (quiz) => {
    setAttemptsQuiz(quiz)
    try {
      const res = await api.get(`/quizzes/${quiz.id}/attempts`)
      setAttempts(Array.isArray(res.data) ? res.data : [])
    } catch {
      setAttempts([])
    }
  }

  // ── answer key ────────────────────────────────────────────────────────────

  const openKeyEditor = async (quiz) => {
    try {
      const res = await api.get(`/quizzes/${quiz.id}`)
      setKeyQuiz(res.data)
    } catch {
      toast.error('Could not load quiz questions')
    }
  }

  const toggleKeyOption = (qIdx, oIdx) => {
    setKeyQuiz((prev) => {
      const qs = [...prev.questions]
      const q = qs[qIdx]
      const opts = (q.questionType || 'single_choice') === 'single_choice'
        ? q.options.map((o, i) => ({ ...o, isCorrect: i === oIdx }))
        : q.options.map((o, i) => i === oIdx ? { ...o, isCorrect: !o.isCorrect } : o)
      qs[qIdx] = { ...q, options: opts }
      return { ...prev, questions: qs }
    })
  }

  const saveAnswerKey = async () => {
    for (let i = 0; i < keyQuiz.questions.length; i++) {
      const q = keyQuiz.questions[i]
      const correct = q.options.filter((o) => o.isCorrect).length
      if ((q.questionType || 'single_choice') === 'single_choice' && correct !== 1) {
        toast.error(`Q${i + 1} must have exactly 1 correct answer`); return
      }
      if (q.questionType === 'multiple_choice' && correct < 1) {
        toast.error(`Q${i + 1} needs at least 1 correct answer`); return
      }
    }
    setSavingKey(true)
    try {
      await api.patch(`/quizzes/${keyQuiz.id}/answer-key`, {
        questions: keyQuiz.questions.map((q) => ({
          questionId: q.id,
          questionType: q.questionType || 'single_choice',
          correctOptionIds: q.options.filter((o) => o.isCorrect).map((o) => o.id),
        })),
      })
      toast.success('Answer key saved & attempts re-scored!')
      setKeyQuiz(null)
      load()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save')
    } finally {
      setSavingKey(false)
    }
  }

  // ── import / AI ───────────────────────────────────────────────────────────

  const handleParseText = () => {
    const qs = parseQuestionsFromText(importText)
    setParsedPreview(qs)
    if (qs.length === 0) toast.error('No questions detected. Check the format.')
    else toast.success(`Parsed ${qs.length} question(s)`)
  }

  const applyImported = (qs) => {
    setForm((p) => ({ ...p, questions: qs }))
    setShowImport(false)
    setShowBuilder(true)
    toast.success(`Loaded ${qs.length} questions into builder`)
  }

  const handleGenerateAI = async (e) => {
    e.preventDefault()
    setAiGenerating(true)
    setAiPreview([])
    try {
      let res
      if (aiFile) {
        const fd = new FormData()
        fd.append('file', aiFile)
        if (aiText.trim()) fd.append('text', aiText.trim())
        fd.append('questionCount', String(aiCount))
        fd.append('questionType', aiType)
        res = await api.post('/quizzes/generate-ai', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      } else {
        res = await api.post('/quizzes/generate-ai', { text: aiText, questionCount: aiCount, questionType: aiType })
      }
      const qs = res.data?.questions || []
      if (!qs.length) { toast.error('No questions generated'); return }
      setAiPreview(qs)
      toast.success(`Generated ${qs.length} question(s)!`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI generation failed')
    } finally {
      setAiGenerating(false)
    }
  }

  // ── render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 bg-slate-200 rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* ── Page Header ── */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-800 rounded-2xl p-6 text-white shadow-md flex items-center justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-md mb-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            AI-Powered Assessment Suite
          </div>
          <h1 className="text-2xl font-black tracking-tight">MCQ Quizzes</h1>
          <p className="text-xs text-blue-100 mt-1">
            Build timed quizzes · Parse from text · Generate with Gemini AI
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setShowImport(true); setShowBuilder(false) }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold border border-white/30 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> AI Import
          </button>
          <button
            onClick={() => { setShowBuilder(true); setShowImport(false) }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-indigo-700 text-xs font-bold shadow hover:bg-blue-50 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Quiz
          </button>
        </div>
      </div>

      {/* ── Import / AI Panel ── */}
      {showImport && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">AI & Bulk Quiz Assistant</h2>
                <p className="text-[11px] text-slate-500">Auto-generate or import questions</p>
              </div>
            </div>
            <button onClick={() => setShowImport(false)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-100">
            {['text', 'ai'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setImportTab(tab)}
                className={`flex-1 py-3 text-xs font-bold transition-colors cursor-pointer ${importTab === tab ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/40' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {tab === 'text' ? '📋 Paste / Upload .txt' : '✨ AI Generator (Gemini)'}
              </button>
            ))}
          </div>

          <div className="p-6">
            {importTab === 'text' ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-500">
                  Paste questions in format: <code className="bg-slate-100 px-1 rounded">1. Question</code> then <code className="bg-slate-100 px-1 rounded">A) Option</code> (use <code className="bg-slate-100 px-1 rounded">*A)</code> for correct answer)
                </p>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={'1. What is 2+2?\nA) 3\n*B) 4\nC) 5\nD) 6'}
                  rows={8}
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-3 font-mono bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
                <div className="flex gap-2">
                  <button onClick={handleParseText} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer">
                    Parse Questions
                  </button>
                  {parsedPreview.length > 0 && (
                    <button onClick={() => applyImported(parsedPreview)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer">
                      Apply {parsedPreview.length} Questions →
                    </button>
                  )}
                </div>
                {parsedPreview.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-600">Preview ({parsedPreview.length} questions):</p>
                    {parsedPreview.slice(0, 3).map((q, i) => (
                      <div key={i} className="bg-slate-50 rounded-xl p-3 text-xs border border-slate-200">
                        <p className="font-semibold text-slate-800 mb-1">{i + 1}. {q.prompt}</p>
                        {q.options.map((o, oi) => (
                          <p key={oi} className={`${o.isCorrect ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                            {String.fromCharCode(65 + oi)}. {o.label} {o.isCorrect ? '✓' : ''}
                          </p>
                        ))}
                      </div>
                    ))}
                    {parsedPreview.length > 3 && <p className="text-xs text-slate-400">...and {parsedPreview.length - 3} more</p>}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleGenerateAI} className="space-y-4">
                <p className="text-xs text-slate-500">Upload a PDF/TXT file or paste study notes. Gemini AI will generate MCQs for you.</p>
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-indigo-200 rounded-xl p-4 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors">
                  <Upload className="w-4 h-4 text-indigo-500" />
                  <span className="text-xs font-semibold text-indigo-600">{aiFile ? aiFile.name : 'Upload PDF or TXT file (optional)'}</span>
                  <input type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => setAiFile(e.target.files?.[0] || null)} />
                </label>
                <textarea
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  placeholder="Or paste study notes / chapter text here..."
                  rows={5}
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
                <div className="flex gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Questions</label>
                    <select value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                      {[3, 5, 8, 10, 15].map((n) => <option key={n}>{n}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Type</label>
                    <select value={aiType} onChange={(e) => setAiType(e.target.value)} className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                      <option value="mixed">Mixed</option>
                      <option value="single_choice">Single Choice</option>
                      <option value="multiple_choice">Multiple Choice</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="submit" disabled={aiGenerating} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer">
                    {aiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {aiGenerating ? 'Generating...' : 'Generate with AI'}
                  </button>
                  {aiPreview.length > 0 && (
                    <button type="button" onClick={() => applyImported(aiPreview)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer">
                      Apply {aiPreview.length} Questions →
                    </button>
                  )}
                </div>
                {aiPreview.length > 0 && (
                  <div className="space-y-2 mt-2">
                    <p className="text-xs font-bold text-slate-600">Preview ({aiPreview.length} questions):</p>
                    {aiPreview.slice(0, 3).map((q, i) => (
                      <div key={i} className="bg-slate-50 rounded-xl p-3 text-xs border border-slate-200">
                        <p className="font-semibold text-slate-800 mb-1">{i + 1}. {q.prompt}</p>
                        {q.options?.map((o, oi) => (
                          <p key={oi} className={`${o.isCorrect ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                            {String.fromCharCode(65 + oi)}. {o.label} {o.isCorrect ? '✓' : ''}
                          </p>
                        ))}
                      </div>
                    ))}
                    {aiPreview.length > 3 && <p className="text-xs text-slate-400">...and {aiPreview.length - 3} more</p>}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Quiz Builder ── */}
      {showBuilder && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" /> Quiz Builder
            </h2>
            <button type="button" onClick={() => setShowBuilder(false)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Quiz meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Quiz Title *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  required
                  placeholder="e.g. Chapter 3 MCQ Quiz"
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Class *</label>
                <select
                  value={form.classId}
                  onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}
                  required
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select class...</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Duration (min)</label>
                <input
                  type="number" min={1} max={240}
                  value={form.durationMinutes}
                  onChange={(e) => setForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))}
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-6 items-center">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.releaseAnswersAfterSubmit}
                  onChange={(e) => setForm((p) => ({ ...p, releaseAnswersAfterSubmit: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-xs font-semibold text-slate-700">Release answers to students after submit</span>
              </label>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Max attempts:</label>
                <input
                  type="number" min={1} max={10}
                  value={form.maxAttempts}
                  onChange={(e) => setForm((p) => ({ ...p, maxAttempts: Number(e.target.value) }))}
                  className="w-16 text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Questions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Questions ({form.questions.length})
                </h3>
                <button
                  type="button"
                  onClick={() => { setShowImport(true); setShowBuilder(true) }}
                  className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Import / AI
                </button>
              </div>
              {form.questions.map((q, idx) => (
                <QuestionBlock
                  key={idx}
                  q={q}
                  idx={idx}
                  totalQ={form.questions.length}
                  onChange={(next) => setForm((p) => { const qs = [...p.questions]; qs[idx] = next; return { ...p, questions: qs } })}
                  onRemove={() => setForm((p) => ({ ...p, questions: p.questions.filter((_, i) => i !== idx) }))}
                />
              ))}
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, questions: [...p.questions, createEmptyQuestion()] }))}
                className="w-full py-3 border-2 border-dashed border-blue-200 rounded-xl text-xs font-bold text-blue-600 hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                + Add Question
              </button>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowBuilder(false)} className="px-5 py-2.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold shadow transition cursor-pointer">
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Publish Quiz
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ── Quiz List ── */}
      {quizzes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-4">
            <CheckSquare className="w-8 h-8 text-indigo-400" />
          </div>
          <h3 className="font-bold text-slate-800 mb-1">No quizzes yet</h3>
          <p className="text-sm text-slate-500 mb-4">Create your first quiz or use AI to generate questions from study material.</p>
          <button onClick={() => setShowBuilder(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Create Quiz
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {quizzes.map((q) => (
            <QuizCard
              key={q.id}
              quiz={q}
              onViewAttempts={viewAttempts}
              onEditKey={openKeyEditor}
              onToggleRelease={handleToggleRelease}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* ── Attempts Modal ── */}
      {attemptsQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Student Attempts</h3>
                <p className="text-xs text-slate-500">{attemptsQuiz.title}</p>
              </div>
              <button onClick={() => setAttemptsQuiz(null)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-4">
              {attempts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">No attempts yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="text-left pb-3 font-bold text-slate-600">Student</th>
                      <th className="text-center pb-3 font-bold text-slate-600">Status</th>
                      <th className="text-center pb-3 font-bold text-slate-600">Score</th>
                      <th className="text-center pb-3 font-bold text-slate-600">Tab Switches</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {attempts.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 font-medium text-slate-800">{a.student?.name || a.studentName || '—'}</td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-bold ${a.status === 'submitted' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-slate-900">
                          {a.score != null ? `${a.score}/${a.totalMarks ?? '?'}` : '—'}
                        </td>
                        <td className="py-2.5 text-center text-slate-500">{a.tabSwitchCount ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Answer Key Editor Modal ── */}
      {keyQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-600" /> Answer Key Editor
                </h3>
                <p className="text-xs text-slate-500">{keyQuiz.title} · Changes re-score existing attempts</p>
              </div>
              <button onClick={() => setKeyQuiz(null)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {keyQuiz.questions?.map((q, qIdx) => (
                <div key={q.id} className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-bold text-slate-700 mb-2">Q{qIdx + 1}. {q.prompt}</p>
                  <div className="space-y-1.5">
                    {q.options?.map((opt, oIdx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleKeyOption(qIdx, oIdx)}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-left border transition-colors cursor-pointer ${opt.isCorrect ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                      >
                        <span className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${opt.isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>
                          {opt.isCorrect && <Check className="w-3 h-3" />}
                        </span>
                        {String.fromCharCode(65 + oIdx)}. {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setKeyQuiz(null)} className="px-5 py-2.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors">
                Cancel
              </button>
              <button onClick={saveAnswerKey} disabled={savingKey} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow transition cursor-pointer">
                {savingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Save & Re-score
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
