import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CheckCircle2, ClipboardList, Copy, FileText, HelpCircle, Layers3, LoaderCircle, MessageSquareText, Sparkles, WandSparkles, FolderOpen, Save, Trash2, AlertCircle, RefreshCw } from 'lucide-react'
import { jsPDF } from 'jspdf'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const sample = 'I need a premium-looking website for my clothing brand. It should have all necessary features and be ready ASAP.'

function App() {
  const [request, setRequest] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [analysisStage, setAnalysisStage] = useState(0)
  const [analysisErrorKind, setAnalysisErrorKind] = useState('general')
  const [clarifying, setClarifying] = useState(false)
  const [error, setError] = useState('')
  const [brief, setBrief] = useState('')
  const [checked, setChecked] = useState({})
  const [answers, setAnswers] = useState({})
  const [questionAnswers, setQuestionAnswers] = useState({})
  const [toast, setToast] = useState(null)
  const toastTimeoutRef = useRef(null)
  const analysisControllerRef = useRef(null)
  const [projectId, setProjectId] = useState(null)
  const [savedProjects, setSavedProjects] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [savingProject, setSavingProject] = useState(false)
  const [ownerKey] = useState(() => {
    const storageKey = 'briefready_owner_key'
    let key = ''
    try {
      key = window.localStorage.getItem(storageKey) || ''
      if (!key) {
        key = window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : `br-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
        window.localStorage.setItem(storageKey, key)
      }
    } catch {
      key = `br-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
    }
    return key
  })

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current)
      analysisControllerRef.current?.abort()
      analysisControllerRef.current = null
    }
  }, [])

  useEffect(() => {
    // On refresh, always begin at the very top of the page.
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }

    const goToTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      const main = document.querySelector('.studio-main')
      if (main) main.scrollTop = 0
    }

    const frame = window.requestAnimationFrame(goToTop)
    const timeout = window.setTimeout(goToTop, 180)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [])

  const readiness = useMemo(() => result ? Math.round((result.confirmed_key_details / result.total_key_details) * 100) : 0, [result])
  const allKeyDetailsConfirmed = Boolean(
    result?.key_details?.length === 8 &&
    result.key_details.every(detail => detail.status === 'confirmed')
  )
  const hasPendingClarifications = Boolean(
    result && (result.questions?.length || result.choice_cards?.length)
  )
  const hasClarificationInput = Boolean(
    Object.values(questionAnswers).some(answer => answer.trim()) ||
    Object.keys(answers).some(index => result?.choice_cards?.[Number(index)]?.options?.[answers[index]])
  )
  const noFurtherClarificationNeeded = allKeyDetailsConfirmed && !hasPendingClarifications

  function showToast(message, type = 'success') {
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current)
    setToast({ message, type })
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimeoutRef.current = null
    }, 3000)
  }

  function dismissToast() {
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current)
    toastTimeoutRef.current = null
    setToast(null)
  }

  function cancelCurrentAnalysis() {
    analysisControllerRef.current?.abort()
    analysisControllerRef.current = null
    setLoading(false)
  }

  function handleRequestEdit(nextRequest) {
    setRequest(nextRequest)
    setResult(null)
    setBrief('')
    setProjectId(null)
    setAnswers({})
    setQuestionAnswers({})
    setChecked({})
    setError('')
    setAnalysisErrorKind('general')
  }

  function startNewProject() {
    cancelCurrentAnalysis()
    setRequest('')
    setResult(null)
    setBrief('')
    setProjectId(null)
    setAnswers({})
    setQuestionAnswers({})
    setChecked({})
    setError('')
    setShowHistory(false)
    setLoading(false)
    setClarifying(false)
    const revealAnalyseButton = () => {
      document.getElementById('analyse-request-button')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      })
    }
    window.requestAnimationFrame(revealAnalyseButton)
    window.setTimeout(revealAnalyseButton, 180)
    window.setTimeout(() => document.getElementById('request')?.focus({ preventScroll: true }), 450)
  }

  function scrollToAnalysisProgress() {
    const target = document.querySelector('.analysis-progress')
    if (!target) return

    // Scroll only by the amount needed to reveal the loading panel at the
    // bottom of the viewport. This keeps the animation visually lower down
    // instead of pulling it up near the sticky navigation.
    const rect = target.getBoundingClientRect()
    const bottomSafeSpace = 44
    const overflow = rect.bottom - (window.innerHeight - bottomSafeSpace)
    if (overflow > 0) {
      window.scrollBy({ top: overflow + 8, left: 0, behavior: 'smooth' })
    }
  }

  function scrollToAnalysisStart() {
    const target = document.getElementById('analysis')
    if (!target) return
    const stickyBar = document.querySelector('.studio-topbar')
    const offset = (stickyBar?.getBoundingClientRect().height || 0) + 22
    const top = target.getBoundingClientRect().top + window.scrollY - offset
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  async function analyze() {
    if (request.trim().length < 10) {
      showToast('Please enter at least 10 characters before analysing.', 'error')
      document.getElementById('request')?.focus({ preventScroll: true })
      return
    }

    setLoading(true)
    setAnalysisStage(0)
    setError('')
    setAnalysisErrorKind('general')
    setResult(null)
    setProjectId(null)
    setAnswers({})
    setQuestionAnswers({})
    setChecked({})

    // Let the loading panel mount before smoothly bringing it into view.
    window.setTimeout(() => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(scrollToAnalysisProgress))
    }, 90)

    analysisControllerRef.current?.abort()
    const controller = new AbortController()
    analysisControllerRef.current = controller
    const timeoutId = window.setTimeout(() => controller.abort(), 60000)
    const stageTimer = window.setInterval(() => setAnalysisStage(stage => (stage + 1) % 4), 2100)

    try {
      const response = await fetch(`${API}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_text: request }),
        signal: controller.signal,
      })

      let body = {}
      const responseText = await response.text()
      if (responseText) {
        try { body = JSON.parse(responseText) }
        catch { body = { detail: responseText.slice(0, 500) } }
        if (!body || typeof body !== 'object') body = { detail: String(body) }
      }

      if (!response.ok) {
        const detail = body.detail || body.message || `The server returned error ${response.status}.`
        const apiError = new Error(String(detail))
        apiError.status = response.status
        throw apiError
      }

      const data = body
      if (!data || !Array.isArray(data.confirmed) || !Array.isArray(data.unclear) || !Array.isArray(data.missing)) {
        throw new Error('The backend returned an unexpected response. Please try again.')
      }

      setResult(data)
      setBrief(data.brief || '')
      window.setTimeout(scrollToAnalysisStart, 520)
      showToast('Request analysed successfully.')
    } catch (e) {
      // Ignore responses from an analysis that was cancelled by starting or
      // opening another project.
      if (analysisControllerRef.current !== controller) return
      const message = String(e?.message || 'Something went wrong while analysing the request.')
      const status = Number(e?.status || 0)
      const isTimeout = e?.name === 'AbortError'
      const isQuota = status === 429 || /quota|rate.?limit|too many requests/i.test(message)
      const isConfig = [401, 403].includes(status) || /api.?key|invalid credentials|permission denied/i.test(message)
      const isAiIssue = /gemini|google.?genai|model|generative ai/i.test(message) || status === 502
      const isConnectionIssue = e instanceof TypeError || /failed to fetch|network|load failed|connection refused/i.test(message)
      const isServerIssue = status >= 500

      setAnalysisErrorKind(
        isTimeout ? 'timeout' : isQuota ? 'quota' : isConfig ? 'config' :
        isAiIssue ? 'ai' : isConnectionIssue ? 'connection' : isServerIssue ? 'server' : 'general'
      )
      setError(message)
    } finally {
      window.clearTimeout(timeoutId)
      window.clearInterval(stageTimer)
      if (analysisControllerRef.current === controller) {
        analysisControllerRef.current = null
        setLoading(false)
      }
    }
  }

async function clarify() {
  if (!result) return

  const clientAnswers = {}

  // Add choices explicitly selected by the user.
  Object.entries(answers).forEach(([cardIndex, optionIndex]) => {
    const card = result.choice_cards[Number(cardIndex)]

    if (card && card.options[optionIndex]) {
      clientAnswers[card.vague_phrase] = card.options[optionIndex]
    }
  })

  // Add answers typed for the open-ended clarification questions.
  Object.entries(questionAnswers).forEach(([questionIndex, answer]) => {
    const question = result.questions[Number(questionIndex)]

    if (question && answer.trim()) {
      clientAnswers[`Client answer to: ${question}`] = answer.trim()
    }
  })

  if (Object.keys(clientAnswers).length === 0) {
    setError('Select a suggested option or type at least one answer before updating the brief.')
    return
  }

  setClarifying(true)
  setError('')

  try {
    const response = await fetch(`${API}/api/clarify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        original_request: request,
        previous_analysis: result,
        client_answers: clientAnswers
      })
    })

    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      throw new Error(body.detail || 'Could not update the project brief.')
    }

    const data = await response.json()

    setResult(data)
    setBrief(data.brief || '')
    setChecked({})
    setAnswers({})
    setQuestionAnswers({})

  } catch (e) {
    setError(`${e.message}. Please check your backend and try again.`)
  } finally {
    setClarifying(false)
  }
}


  async function loadProjects() {
    if (showHistory) {
      setShowHistory(false)
      return
    }

    setShowHistory(true)
    setHistoryLoading(true)
    try {
      const response = await fetch(
        `${API}/api/projects?owner_key=${encodeURIComponent(ownerKey)}`
      )
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.detail || 'Could not load saved projects.')
      }
      const data = await response.json()
      setSavedProjects(data)
    } catch (e) {
      showToast(`${e.message} Please check the backend.`, 'error')
    } finally {
      setHistoryLoading(false)
    }
  }

  async function saveProject() {
    if (!result) {
      showToast('Analyse a request before saving a project.', 'error')
      return
    }

    setSavingProject(true)
    const payload = {
      owner_key: ownerKey,
      title: request.trim().replace(/\s+/g, ' ').slice(0, 80),
      original_request: request,
      analysis: { ...result, brief },
    }

    try {
      const url = projectId
        ? `${API}/api/projects/${projectId}`
        : `${API}/api/projects`
      const response = await fetch(url, {
        method: projectId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.detail || 'Could not save this project.')
      }
      const saved = await response.json()
      setProjectId(saved.id)
      showToast(projectId ? 'Project updated.' : 'Project saved.')
      if (showHistory) await loadProjects()
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setSavingProject(false)
    }
  }

  async function openProject(id) {
    cancelCurrentAnalysis()
    setHistoryLoading(true)
    try {
      const response = await fetch(
        `${API}/api/projects/${id}?owner_key=${encodeURIComponent(ownerKey)}`
      )
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.detail || 'Could not open this project.')
      }
      const data = await response.json()
      setProjectId(data.id)
      setRequest(data.original_request || '')
      setResult(data.analysis)
      setBrief(data.analysis?.brief || '')
      setAnswers({})
      setQuestionAnswers({})
      setChecked({})
      setError('')
      setShowHistory(false)
      window.setTimeout(scrollToAnalysisStart, 520)
      showToast('Project opened.')
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setHistoryLoading(false)
    }
  }

  async function deleteProject(id) {
    if (!window.confirm('Delete this saved project? This cannot be undone.')) return
    try {
      const response = await fetch(
        `${API}/api/projects/${id}?owner_key=${encodeURIComponent(ownerKey)}`,
        { method: 'DELETE' }
      )
      if (!response.ok) throw new Error('Could not delete this project.')
      setSavedProjects(projects => projects.filter(project => project.id !== id))
      if (projectId === id) setProjectId(null)
      showToast('Project deleted.')
    } catch (e) {
      showToast(e.message, 'error')
    }
  }

  async function copy(text) {
    if (!text?.trim()) {
      showToast('There is nothing to copy yet.', 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied successfully!')
    } catch {
      showToast('Unable to copy. Please check browser permissions.', 'error')
    }
  }
  function exportBrief() {
    if (!result || !brief.trim()) {
      showToast('Analyse a request before exporting the PDF.', 'error')
      return
    }

    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const margin = 18
    const contentWidth = pageWidth - margin * 2
    let y = 20

    const maroon = [91, 16, 38]
    const rust = [181, 96, 69]
    const ink = [35, 47, 57]
    const muted = [105, 111, 112]
    const cream = [250, 246, 238]
    const gold = [201, 154, 58]

    const addPageIfNeeded = (height = 12) => {
      if (y + height > pageHeight - 18) {
        doc.addPage()
        y = 20
      }
    }

    const addSection = (heading) => {
      // Keep section headings with the content that follows instead of
      // leaving a heading stranded at the bottom of a page.
      addPageIfNeeded(30)
      y += 4
      doc.setFillColor(...maroon)
      doc.roundedRect(margin, y - 5, contentWidth, 10, 2, 2, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(255, 255, 255)
      doc.text(heading.toUpperCase(), margin + 4, y + 1.5)
      y += 13
    }

    const addText = (text, options = {}) => {
      const { size = 9.5, color = ink, bold = false, indent = 0, lineGap = 1.25 } = options
      const value = String(text ?? '').trim() || 'Not provided'
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      doc.setFontSize(size)
      doc.setTextColor(...color)
      const lines = doc.splitTextToSize(value, contentWidth - indent)
      const lineHeight = size * 0.3528 * lineGap
      addPageIfNeeded(lines.length * lineHeight + 3)
      doc.text(lines, margin + indent, y)
      y += lines.length * lineHeight + 3
    }

    const formatItem = (item) => {
      if (typeof item === 'string') return item
      if (!item || typeof item !== 'object') return String(item ?? '')
      return item.requirement || item.field || item.name || item.text || item.detail || JSON.stringify(item)
    }

    const normalizeLabel = (value) => String(value ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()

    const isConfirmedChecklistItem = (item, index) => {
      if (checked[index]) return true

      const checklistLabel = normalizeLabel(formatItem(item))
      const keyDetails = result.key_details || []
      const matchingDetail = keyDetails.find(detail => {
        const labels = [
          detail.field,
          detail.name,
          detail.label,
          detail.title,
          detail.requirement,
          detail.key,
        ].map(normalizeLabel).filter(Boolean)
        return labels.some(label =>
          checklistLabel.includes(label) || label.includes(checklistLabel)
        )
      })

      if (matchingDetail) {
        return String(matchingDetail.status || '').toLowerCase() === 'confirmed'
      }

      // Fallback for responses where confirmed items are returned separately.
      return (result.confirmed || []).some(detail => {
        const label = normalizeLabel(formatItem(detail))
        return label && (checklistLabel.includes(label) || label.includes(checklistLabel))
      })
    }

    // Cover header
    doc.setFillColor(...maroon)
    doc.rect(0, 0, pageWidth, 48, 'F')
    doc.setFillColor(...gold)
    doc.circle(margin + 3, 17, 3, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(255, 224, 164)
    doc.text('TECH TRAILS  /  PROJECT DOCUMENT', margin + 10, 18)
    doc.setFontSize(23)
    doc.setTextColor(255, 255, 255)
    doc.text('BriefReady', margin, 33)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(245, 232, 224)
    doc.text('Project brief and requirements review', margin, 41)
    y = 61

    addSection('Project request')
    addText(request, { size: 9.5 })
    addSection('Requirements overview')

    const groups = [
      { title: 'Confirmed', items: result.confirmed || [], color: [48, 112, 79] },
      { title: 'Unclear', items: result.unclear || [], color: [169, 119, 35] },
      { title: 'Missing', items: result.missing || [], color: [166, 72, 66] },
    ]

    groups.forEach(group => {
      addPageIfNeeded(12)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...group.color)
      doc.text(`${group.title} (${group.items.length})`, margin, y)
      y += 6
      if (!group.items.length) {
        addText('None identified.', { size: 9, color: muted, indent: 2 })
      } else {
        group.items.forEach(item => addText(`- ${formatItem(item)}`, { size: 9, indent: 2 }))
      }
      y += 2
    })


    addSection('Professional project brief')
    addText(brief, { size: 9.5, lineGap: 1.35 })

    addSection('Deliverables checklist')
    const checklist = result.checklist || []
    if (checklist.length) {
      checklist.forEach((item, index) => {
        const done = isConfirmedChecklistItem(item, index)
        const label = formatItem(item)
        const lineHeight = 7
        addPageIfNeeded(lineHeight + 4)

        // Draw a clear, filled check box for confirmed items.
        const boxX = margin + 2
        const boxY = y - 3.2
        doc.setDrawColor(...(done ? [48, 112, 79] : [170, 170, 160]))
        doc.setFillColor(...(done ? [48, 112, 79] : [255, 255, 255]))
        doc.roundedRect(boxX, boxY, 3.5, 3.5, 0.7, 0.7, 'FD')
        if (done) {
          doc.setDrawColor(255, 255, 255)
          doc.setLineWidth(0.45)
          doc.line(boxX + 0.8, boxY + 1.8, boxX + 1.5, boxY + 2.5)
          doc.line(boxX + 1.5, boxY + 2.5, boxX + 2.8, boxY + 0.9)
        }

        addText(label, {
          size: 9,
          indent: 9,
          color: done ? [48, 92, 66] : ink,
          bold: done,
        })
      })
    } else {
      addText('No checklist items were generated.', { size: 9, color: muted })
    }

    addSection('Questions for the client')
    const questions = result.questions || []
    if (questions.length) {
      questions.forEach((question, index) => addText(`${index + 1}. ${formatItem(question)}`, { size: 9, indent: 2 }))
    } else {
      addText('No pending clarification questions.', { size: 9, color: muted })
    }

    // Footer on every page
    const totalPages = doc.getNumberOfPages()
    for (let page = 1; page <= totalPages; page += 1) {
      doc.setPage(page)
      doc.setDrawColor(222, 211, 193)
      doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...muted)
      doc.text('BriefReady | Review the requirements with the client before approval.', margin, pageHeight - 8)
      doc.text(`${page} / ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' })
    }

    const safeName = (request || 'project-brief')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 35) || 'project-brief'

    doc.save(`briefready-${safeName}.pdf`)
    showToast('Your project brief PDF is ready!')
  }

  return (
    <div className="app-shell studio-shell" id="top">
      <aside className="studio-sidebar">
        <a className="studio-brand" href="#top"><span className="studio-brand-mark"><Layers3 size={19}/></span><span>BriefReady</span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="studio-nav" aria-label="Workspace navigation">
          <button type="button" className="active new-project-nav" onClick={startNewProject}><FileText size={17}/>Start a project</button>
          {result && (
            <>
              <a href="#analysis"><Layers3 size={17}/>Analysis</a>
              <a href="#clarifications"><MessageSquareText size={17}/>Clarifications</a>
              <a href="#brief"><ClipboardList size={17}/>Project brief</a>
            </>
          )}
          <button
            type="button"
            className={`history-nav-button ${showHistory ? 'history-open' : ''}`}
            onClick={loadProjects}
            aria-expanded={showHistory}
          >
            <FolderOpen size={17}/>
            <span>My projects</span>
            <span className={`history-chevron ${showHistory ? 'expanded' : ''}`}>⌄</span>
          </button>
          {showHistory && (
            <div className="sidebar-project-menu">
              <div className="sidebar-project-menu-title">YOUR PROJECTS</div>
              {historyLoading ? (
                <div className="sidebar-project-empty"><LoaderCircle className="spin" size={15}/> Loading...</div>
              ) : savedProjects.length ? (
                <div className="sidebar-project-items">
                  {savedProjects.map(project => (
                    <div className="sidebar-project-row" key={project.id}>
                      <button type="button" className="sidebar-project-open" onClick={() => openProject(project.id)} aria-label={`Open project: ${project.title}`}>
                        <FileText size={15}/>
                        <span>{project.title}</span>
                      </button>
                      <button type="button" className="sidebar-project-delete" title={`Delete ${project.title}`} aria-label={`Delete ${project.title}`} onClick={() => deleteProject(project.id)}>
                        <Trash2 size={14}/>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="sidebar-project-empty">No saved projects yet.</div>
              )}
            </div>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><Sparkles size={16}/><strong>Clarity before commitment</strong><p>Make every project decision visible before development begins.</p></div>
          <div className="sidebar-user"><span>TT</span><div><b>Tech Trails</b><small>Project workspace</small></div></div>
        </div>
      </aside>

      <div className="studio-main">
        <header className="studio-topbar">
          <div className="mobile-brand"><span className="studio-brand-mark"><Layers3 size={17}/></span>BriefReady</div>
          <div className="topbar-context"><span className="online-dot"/> AI PROJECT BRIEFING STUDIO</div>
          <button type="button" className="topbar-new" onClick={startNewProject}><Sparkles size={15}/> New project <ArrowRight size={15}/></button>
        </header>

        <main className="studio-content">
          {toast && (
            <div className={`toast-message ${toast.type}`} role="status" aria-live="polite">
              {toast.type === 'success' ? <CheckCircle2 size={18}/> : <HelpCircle size={18}/>}
              <span>{toast.message}</span>
              <button className="toast-close" onClick={dismissToast} aria-label="Dismiss notification">×</button>
            </div>
          )}

          <motion.section className="studio-hero" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.7,ease:[0.22,1,0.36,1]}}>
            <div className="hero-copy">
              <div className="eyebrow"><Sparkles size={14}/> THE PROJECT CLARITY WORKSPACE</div>
              <h1>Start every project<br/><em>on the same page.</em></h1>
              <p>Turn informal client messages into a clear, reviewable project brief. Understand what's confirmed, what needs clarity, and what should happen next.</p>
              <div className="hero-points"><span><CheckCircle2 size={16}/> Evidence-linked</span><span><CheckCircle2 size={16}/> Human-reviewed</span><span><CheckCircle2 size={16}/> No silent assumptions</span></div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="hero-glow"/>
              <motion.div className="visual-request" animate={{y:[0,-7,0],rotate:[-3,-1,-3]}} transition={{duration:6,repeat:Infinity,ease:"easeInOut"}}><small>CLIENT REQUEST</small><i/><i/><i className="short-line"/></motion.div>
              <motion.div className="visual-arrow" animate={{x:[0,7,0]}} transition={{duration:2.8,repeat:Infinity}}><ArrowRight size={34}/></motion.div>
              <motion.div className="visual-brief" animate={{y:[0,8,0],rotate:[3,1,3]}} transition={{duration:6.5,repeat:Infinity,ease:"easeInOut"}}><div><FileText size={19}/><b>Project brief</b><CheckCircle2 size={18}/></div><span/><span/><span className="short-line"/></motion.div>
              <div className="visual-caption"><Sparkles size={14}/> Clarity, not guesswork</div>
            </div>
          </motion.section>

          <motion.section className="request-section" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.12,duration:.5}}>
            <div className="section-heading"><div><div className="eyebrow dark">01 / START WITH THE SOURCE</div><h2>What's the client asking for?</h2><p>Paste the client's original message. We'll make the unknowns visible.</p></div><span className="step-label">01 <i/> 02 <i/> 03</span></div>
            <div className="input-card studio-input-card">
              <div className="input-card-top"><label htmlFor="request"><MessageSquareText size={17}/> CLIENT'S ORIGINAL MESSAGE</label><button type="button" className="text-button load-example-button" onClick={() => handleRequestEdit(sample)} aria-label="Load example request">Load example</button></div>
              <textarea id="request" value={request} onChange={e => handleRequestEdit(e.target.value)} disabled={loading} placeholder="Example: I need a website for my business..."/>
              <div className="example-prompts"><span>Try an example</span><button onClick={()=>handleRequestEdit("I need a premium e-commerce website for my clothing brand with product listings, secure payments and customer accounts.")} disabled={loading}>E-commerce</button><button onClick={()=>handleRequestEdit("Build a mobile app for booking fitness classes, managing subscriptions and tracking progress.")} disabled={loading}>Mobile app</button><button onClick={()=>handleRequestEdit("I need a portfolio website to showcase my design work and attract new clients.")} disabled={loading}>Portfolio</button></div>
              <div className="input-bottom"><span>{request.length} characters · Original wording is preserved</span><button id="analyse-request-button" className="primary-button" onClick={analyze} disabled={loading}>{loading ? <><Sparkles className="sparkle-pulse" size={17}/> Analysing...</> : <><Sparkles size={16}/> Analyse request <ArrowRight size={17}/></>}</button></div>
              <AnimatePresence>
                {loading && <motion.div className="analysis-progress" role="status" aria-live="polite" initial={{opacity:0,y:14,scale:.985}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-8,scale:.985}} transition={{duration:.38,ease:[0.22,1,0.36,1]}}>
                  <div className="analysis-orb-wrap"><div className="analysis-orb"><span/><span/><span/><Sparkles size={22}/></div></div>
                  <div className="analysis-progress-copy"><div className="analysis-progress-top"><strong>BriefReady is working on your request</strong><span className="live-indicator"><i/> LIVE</span></div>
                    <AnimatePresence mode="wait"><motion.p key={analysisStage} initial={{opacity:0,y:7}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:.22}}>{['Reading the original request…','Identifying confirmed details…','Checking what needs clarification…','Putting your project brief together…'][analysisStage]}</motion.p></AnimatePresence>
                    <div className="analysis-track"><i/></div><div className="analysis-stage-labels"><span className={analysisStage>=0?'active':''}>Understand</span><span className={analysisStage>=1?'active':''}>Review</span><span className={analysisStage>=2?'active':''}>Clarify</span><span className={analysisStage>=3?'active':''}>Prepare</span></div>
                  </div>
                </motion.div>}
              </AnimatePresence>
              {error && !result && <motion.div className={`analysis-error-card ${analysisErrorKind}`} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.35}} role="alert">
                <span className="analysis-error-icon"><AlertCircle size={19}/></span>
                <div className="analysis-error-copy">
                  <strong>{analysisErrorKind==='timeout'?'Analysis is taking too long':analysisErrorKind==='quota'?'AI usage limit reached':analysisErrorKind==='config'?'AI configuration issue':analysisErrorKind==='ai'?'AI service issue':analysisErrorKind==='connection'?'Could not reach the backend':analysisErrorKind==='server'?'Backend temporarily unavailable':'Analysis could not be completed'}</strong>
                  <p>{analysisErrorKind==='timeout'?'The request took longer than 60 seconds. The service may be busy; please try again.':analysisErrorKind==='quota'?'The AI provider has reached its current usage limit. Wait a little and try again, or check the API quota.':analysisErrorKind==='config'?'The backend could not authenticate with the AI provider. Check that the API key and provider configuration are valid.':analysisErrorKind==='ai'?'The AI provider could not process this request. It may be temporarily unavailable or experiencing an internal error.':analysisErrorKind==='connection'?'BriefReady could not connect to its backend. Check your connection; if the backend is hosted on a free service, it may need a moment to wake up.':analysisErrorKind==='server'?'The backend returned a server error. Please wait briefly and retry.':'Something unexpected happened while processing your request. Please try again.'}</p>
                  <small>Technical detail: {error}</small>
                </div>
                <button className="analysis-retry" onClick={analyze} disabled={loading}><RefreshCw size={14}/> Try again</button>
              </motion.div>}
              {error && result && <p className="error-text">{error}</p>}
            </div>
          </motion.section>


          <AnimatePresence mode="wait">
          {result && (
            <motion.section key="analysis-results" className="results studio-results" id="analysis" aria-live="polite" initial={{opacity:0,x:42,y:12,scale:.985,filter:"blur(8px)"}} animate={{opacity:1,x:0,y:0,scale:1,filter:"blur(0px)"}} exit={{opacity:0,x:-28,y:-8,scale:.985,filter:"blur(6px)"}} transition={{duration:.78,ease:[0.22,1,0.36,1]}}>
              <div className="results-heading"><div><div className="eyebrow dark">02 / ANALYSIS OVERVIEW</div><h2>Your brief, made clearer.</h2><p>Review every item before treating it as an agreed requirement.</p></div><div className="readiness"><div className="readiness-ring" style={{'--progress': `${readiness}%`}}><strong>{result.confirmed_key_details}<small>/{result.total_key_details}</small></strong></div><span><b>{readiness}% clarity</b><small>Key details confirmed</small></span></div></div>
              {allKeyDetailsConfirmed && <div className="completion-banner" role="status"><span className="completion-icon"><CheckCircle2 size={19}/></span><div><strong>All 8 key details confirmed</strong><p>Your project brief has all required information. Review the draft and export it when ready.</p></div><span className="completion-count">8/8</span></div>}
              <div className="status-grid">
                <StatusCard type="confirmed" title="Confirmed" subtitle="Explicitly stated" items={result.confirmed}/>
                <StatusCard type="unclear" title="Unclear" subtitle="Needs more detail" items={result.unclear}/>
                <StatusCard type="missing" title="Missing" subtitle="Not in the request" items={result.missing}/>
              </div>
              <div className="result-columns" id="clarifications">
                <motion.div className="panel" initial={{opacity:0,x:-24,y:10}} animate={{opacity:1,x:0,y:0}} transition={{delay:.12,duration:.5,ease:[0.22,1,0.36,1]}}><div className="panel-title"><span className="panel-icon"><HelpCircle size={18}/></span><div><h3>Questions to clarify</h3><p>Prioritised questions to send to the client</p></div><span className="panel-count">{result.questions.length}</span></div><div className="question-list">
                  {result.questions.length ? result.questions.map((q,i)=><div className="question-row question-answer-row" key={i}><span className="question-number">{String(i+1).padStart(2,'0')}</span><div className="question-answer-content"><p>{q}</p><textarea className="question-answer-input" value={questionAnswers[i]||''} onChange={e=>setQuestionAnswers(previous=>({...previous,[i]:e.target.value}))} placeholder="Type the client's answer here..." rows={2} aria-label={`Answer to question ${i+1}`}/></div><button title="Copy question" onClick={()=>copy(q)}><Copy size={15}/></button></div>) : <div className="resolved-state"><CheckCircle2 size={17}/><span>{allKeyDetailsConfirmed?'All key details are confirmed. No further questions.':'No additional clarification questions were generated.'}</span></div>}
                </div></motion.div>
                <motion.div className="panel" initial={{opacity:0,x:24,y:10}} animate={{opacity:1,x:0,y:0}} transition={{delay:.2,duration:.5,ease:[0.22,1,0.36,1]}}><div className="panel-title"><span className="panel-icon"><WandSparkles size={18}/></span><div><h3>Did you mean...?</h3><p>Suggestions — not approved requirements</p></div></div>
                  {result.choice_cards.length ? result.choice_cards.map((card,i)=><div className="choice-card" key={i}><div className="choice-phrase">“{card.vague_phrase}”</div>{card.options.map((option,j)=><button className={`choice-option ${answers[i]===j?'selected':''}`} key={j} onClick={()=>setAnswers(a=>({...a,[i]:j}))}><span>{String.fromCharCode(65+j)}</span>{option}{answers[i]===j&&<Check size={15}/>}</button>)}<small>{answers[i]!==undefined?'Selected as a draft response — confirm with the client.':'Choose an interpretation to prepare a clarification.'}</small></div>) : <p className="empty-note">No obvious vague phrases were detected. Review the missing decisions with the client.</p>}
                  {noFurtherClarificationNeeded ? <div className="no-more-clarification"><CheckCircle2 size={17}/><span>Nothing else needs clarification. Your brief is ready for review.</span></div> : <><button className="primary-button update-button" onClick={clarify} disabled={clarifying||loading||!hasClarificationInput}>{clarifying?<><LoaderCircle className="spin" size={17}/> Updating brief...</>:<>Update brief <ArrowRight size={17}/></>}</button>{!hasClarificationInput&&<p className="clarify-hint">Enter an answer or select a suggestion to enable this button.</p>}</>}
                  {error&&<p className="error-text clarify-error">{error}</p>}
                </motion.div>
              </div>
              <motion.div className="panel brief-panel" id="brief" initial={{opacity:0,y:28,scale:.985}} animate={{opacity:1,y:0,scale:1}} transition={{delay:.28,duration:.55,ease:[0.22,1,0.36,1]}}><div className="panel-title"><span className="panel-icon"><FileText size={18}/></span><div><h3>Professional project brief</h3><p>Review the structured draft, edit anything necessary, then export it for your client.</p></div><button className="outline-button" onClick={()=>copy(brief)}><Copy size={15}/> Copy</button></div><textarea className="brief-editor" value={brief} onChange={e=>setBrief(e.target.value)} spellCheck="true" aria-label="Editable professional project brief"/><div className="checklist"><h4><ClipboardList size={16}/> Deliverables checklist</h4>{result.checklist.map((item,i)=><label key={i}><input type="checkbox" checked={!!checked[i]} onChange={e=>setChecked(c=>({...c,[i]:e.target.checked}))}/><span className={checked[i]?'checked':''}>{item}</span></label>)}</div><div className="brief-actions"><span>Review and edit before sharing with your client.</span><div className="brief-action-buttons"><button className="outline-button" onClick={saveProject} disabled={savingProject}>{savingProject ? <><LoaderCircle className="spin" size={15}/> Saving...</> : <><Save size={15}/> {projectId ? "Update saved project" : "Save project"}</>}</button><button className="primary-button" onClick={exportBrief}>Export PDF <ArrowRight size={16}/></button></div></div></motion.div>
              <p className="disclaimer">BriefReady creates a draft for human review. Suggestions and readiness scores do not represent client approval.</p>
            </motion.section>
          )}
          </AnimatePresence>

          <section className="how studio-how" id="how"><div className="eyebrow dark">A SIMPLE, TRANSPARENT WORKFLOW</div><h2>Clarity in three steps.</h2><div className="how-grid"><motion.div initial={{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.35}} transition={{duration:.5}} whileHover={{y:-6}}><span>01</span><h3>Paste the request</h3><p>Start with the client's actual words. No special format needed.</p></motion.div><motion.div initial={{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.35}} transition={{duration:.5,delay:.1}} whileHover={{y:-6}}><span>02</span><h3>Review the gaps</h3><p>See evidence-backed requirements, ambiguous phrases and missing decisions.</p></motion.div><motion.div initial={{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.35}} transition={{duration:.5,delay:.2}} whileHover={{y:-6}}><span>03</span><h3>Clarify and align</h3><p>Prepare questions and an editable brief before work begins.</p></motion.div></div></section>
          <section className="bottom-cta studio-cta"><div><div className="eyebrow">BUILT FOR BETTER PROJECT STARTS</div><h2>Fewer assumptions.<br/>Better conversations.</h2></div><p>BriefReady helps freelancers and small teams turn an informal first message into a shared understanding of project scope.</p></section>
        </main>
        <footer className="studio-footer"><a className="studio-brand" href="#top"><span className="studio-brand-mark"><Layers3 size={16}/></span><span>BriefReady</span></a><span>Make the brief clear before the build begins.</span><span>Tech Trails</span></footer>
      </div>
    </div>
  )

}

function StatusCard({type,title,subtitle,items}) {
  const [expanded,setExpanded] = useState(true)
  const icon = type === 'confirmed' ? <CheckCircle2 size={18}/> : type === 'unclear' ? <HelpCircle size={18}/> : <FileText size={18}/>
  return (
    <motion.div className={`status-card ${type}`} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} whileHover={{y:-5}} transition={{duration:.35}}>
      <button className="status-head" onClick={()=>setExpanded(x=>!x)} aria-expanded={expanded}>
        <span className="status-icon">{icon}</span><span className="status-title"><b>{title}</b><small>{subtitle}</small></span><strong>{items.length}</strong>
      </button>
      <AnimatePresence initial={false}>
        {expanded && <motion.div className="status-items" initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} transition={{duration:.25}}>{items.length?items.map((item,i)=><div className="requirement" key={i}><b>{item.requirement}</b>{item.evidence&&<blockquote>“{item.evidence}”</blockquote>}<p>{item.explanation}</p></div>):<p className="empty-note">No items identified.</p>}</motion.div>}
      </AnimatePresence>
    </motion.div>
  )
}

export default App
