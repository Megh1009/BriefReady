import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CheckCircle2, ClipboardList, Copy, FileText, HelpCircle, Layers3, LoaderCircle, MessageSquareText, Sparkles, WandSparkles } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const sample = 'I need a premium-looking website for my clothing brand. It should have all necessary features and be ready ASAP.'

function App() {
  const [request, setRequest] = useState(sample)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [clarifying, setClarifying] = useState(false)
  const [error, setError] = useState('')
  const [demo, setDemo] = useState(false)
  const [brief, setBrief] = useState('')
  const [checked, setChecked] = useState({})
  const [answers, setAnswers] = useState({})
  const [questionAnswers, setQuestionAnswers] = useState({})
  const [toast, setToast] = useState(null)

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
    setToast({ message, type })
    window.setTimeout(() => setToast(null), 3000)
  }

  async function analyze() {
    if (request.trim().length < 10) { setError('Please enter a little more detail (at least 10 characters).'); return }
    setLoading(true); setError(''); setResult(null); setAnswers({}); setQuestionAnswers({}); setChecked({})
    try {
      const response = await fetch(`${API}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request_text: request }) })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.detail || 'Could not analyse this request.') }
      const data = await response.json()
      setResult(data); setBrief(data.brief || ''); setDemo(!import.meta.env.VITE_DEMO_LABEL && !data.confirmed.length && !data.unclear.length)
      showToast('Request analysed successfully.')
    } catch (e) { setError(`${e.message}. Make sure the FastAPI backend is running.`) }
    finally { setLoading(false) }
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

  async function copy(text) {
    if (!text?.trim()) {
      showToast('There is nothing to copy yet.', 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied successfully!')
    } catch (e) {
      showToast('Unable to copy. Please check browser permissions.', 'error')
    }
  }
  function exportBrief() {
    const content = `${brief}\n\nDELIVERABLES CHECKLIST\n${(result?.checklist || []).map(x => `- ${x}`).join('\n')}\n\nQUESTIONS FOR CLIENT\n${(result?.questions || []).map(x => `- ${x}`).join('\n')}`
    const blob = new Blob([content], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'briefready-project-brief.txt'; a.click(); URL.revokeObjectURL(url)
    showToast('Your project brief has been exported!')
  }

  return (
    <div className="app-shell studio-shell" id="top">
      <aside className="studio-sidebar">
        <a className="studio-brand" href="#top"><span className="studio-brand-mark"><Layers3 size={19}/></span><span>BriefReady</span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="studio-nav" aria-label="Workspace navigation">
          <a className="active" href="#top"><FileText size={17}/>New brief</a>
          <a href="#analysis"><Layers3 size={17}/>Analysis</a>
          <a href="#clarifications"><MessageSquareText size={17}/>Clarifications</a>
          <a href="#brief"><ClipboardList size={17}/>Project brief</a>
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
          <a className="topbar-new" href="#top"><Sparkles size={15}/> New brief <ArrowRight size={15}/></a>
        </header>

        <main className="studio-content">
          {toast && (
            <div className={`toast-message ${toast.type}`} role="status" aria-live="polite">
              {toast.type === 'success' ? <CheckCircle2 size={18}/> : <HelpCircle size={18}/>}
              <span>{toast.message}</span>
              <button className="toast-close" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button>
            </div>
          )}

          <motion.section className="studio-hero" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.55,ease:"easeOut"}}>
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
              <div className="input-card-top"><label htmlFor="request"><MessageSquareText size={17}/> CLIENT'S ORIGINAL MESSAGE</label><button className="text-button" onClick={() => setRequest(sample)}>Load example</button></div>
              <textarea id="request" value={request} onChange={e => setRequest(e.target.value)} placeholder="Example: I need a website for my business..."/>
              <div className="example-prompts"><span>Try an example</span><button onClick={()=>setRequest("I need a premium e-commerce website for my clothing brand with product listings, secure payments and customer accounts.")}>E-commerce</button><button onClick={()=>setRequest("Build a mobile app for booking fitness classes, managing subscriptions and tracking progress.")}>Mobile app</button><button onClick={()=>setRequest("I need a portfolio website to showcase my design work and attract new clients.")}>Portfolio</button></div>
              <div className="input-bottom"><span>{request.length} characters · Original wording is preserved</span><button className="primary-button" onClick={analyze} disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17}/> Analysing...</> : <><Sparkles size={16}/> Analyse request <ArrowRight size={17}/></>}</button></div>
              {error && <p className="error-text">{error}</p>}
            </div>
          </motion.section>

          {result && (
            <motion.section className="results studio-results" id="analysis" aria-live="polite" initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} transition={{duration:.55}}>
              <div className="results-heading"><div><div className="eyebrow dark">02 / ANALYSIS OVERVIEW</div><h2>Your brief, made clearer.</h2><p>Review every item before treating it as an agreed requirement.</p></div><div className="readiness"><div className="readiness-ring" style={{'--progress': `${readiness}%`}}><strong>{result.confirmed_key_details}<small>/{result.total_key_details}</small></strong></div><span><b>{readiness}% clarity</b><small>Key details confirmed</small></span></div></div>
              {allKeyDetailsConfirmed && <div className="completion-banner" role="status"><span className="completion-icon"><CheckCircle2 size={19}/></span><div><strong>All 8 key details confirmed</strong><p>Your project brief has all required information. Review the draft and export it when ready.</p></div><span className="completion-count">8/8</span></div>}
              <div className="status-grid">
                <StatusCard type="confirmed" title="Confirmed" subtitle="Explicitly stated" items={result.confirmed}/>
                <StatusCard type="unclear" title="Unclear" subtitle="Needs more detail" items={result.unclear}/>
                <StatusCard type="missing" title="Missing" subtitle="Not in the request" items={result.missing}/>
              </div>
              <div className="result-columns" id="clarifications">
                <motion.div className="panel" initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:.08}}><div className="panel-title"><span className="panel-icon"><HelpCircle size={18}/></span><div><h3>Questions to clarify</h3><p>Prioritised questions to send to the client</p></div><span className="panel-count">{result.questions.length}</span></div><div className="question-list">
                  {result.questions.length ? result.questions.map((q,i)=><div className="question-row question-answer-row" key={i}><span className="question-number">{String(i+1).padStart(2,'0')}</span><div className="question-answer-content"><p>{q}</p><textarea className="question-answer-input" value={questionAnswers[i]||''} onChange={e=>setQuestionAnswers(previous=>({...previous,[i]:e.target.value}))} placeholder="Type the client's answer here..." rows={2} aria-label={`Answer to question ${i+1}`}/></div><button title="Copy question" onClick={()=>copy(q)}><Copy size={15}/></button></div>) : <div className="resolved-state"><CheckCircle2 size={17}/><span>{allKeyDetailsConfirmed?'All key details are confirmed. No further questions.':'No additional clarification questions were generated.'}</span></div>}
                </div></motion.div>
                <motion.div className="panel" initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:.16}}><div className="panel-title"><span className="panel-icon"><WandSparkles size={18}/></span><div><h3>Did you mean...?</h3><p>Suggestions — not approved requirements</p></div></div>
                  {result.choice_cards.length ? result.choice_cards.map((card,i)=><div className="choice-card" key={i}><div className="choice-phrase">“{card.vague_phrase}”</div>{card.options.map((option,j)=><button className={`choice-option ${answers[i]===j?'selected':''}`} key={j} onClick={()=>setAnswers(a=>({...a,[i]:j}))}><span>{String.fromCharCode(65+j)}</span>{option}{answers[i]===j&&<Check size={15}/>}</button>)}<small>{answers[i]!==undefined?'Selected as a draft response — confirm with the client.':'Choose an interpretation to prepare a clarification.'}</small></div>) : <p className="empty-note">No obvious vague phrases were detected. Review the missing decisions with the client.</p>}
                  {noFurtherClarificationNeeded ? <div className="no-more-clarification"><CheckCircle2 size={17}/><span>Nothing else needs clarification. Your brief is ready for review.</span></div> : <><button className="primary-button update-button" onClick={clarify} disabled={clarifying||loading||!hasClarificationInput}>{clarifying?<><LoaderCircle className="spin" size={17}/> Updating brief...</>:<>Update brief <ArrowRight size={17}/></>}</button>{!hasClarificationInput&&<p className="clarify-hint">Enter an answer or select a suggestion to enable this button.</p>}</>}
                  {error&&<p className="error-text clarify-error">{error}</p>}
                </motion.div>
              </div>
              <motion.div className="panel brief-panel" id="brief" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{delay:.22}}><div className="panel-title"><span className="panel-icon"><FileText size={18}/></span><div><h3>Professional project brief</h3><p>Review the structured draft, edit anything necessary, then export it for your client.</p></div><button className="outline-button" onClick={()=>copy(brief)}><Copy size={15}/> Copy</button></div><textarea className="brief-editor" value={brief} onChange={e=>setBrief(e.target.value)} spellCheck="true" aria-label="Editable professional project brief"/><div className="checklist"><h4><ClipboardList size={16}/> Deliverables checklist</h4>{result.checklist.map((item,i)=><label key={i}><input type="checkbox" checked={!!checked[i]} onChange={e=>setChecked(c=>({...c,[i]:e.target.checked}))}/><span className={checked[i]?'checked':''}>{item}</span></label>)}</div><div className="brief-actions"><span>Review and edit before sharing with your client.</span><button className="primary-button" onClick={exportBrief}>Export brief <ArrowRight size={16}/></button></div></motion.div>
              <p className="disclaimer">BriefReady creates a draft for human review. Suggestions and readiness scores do not represent client approval.</p>
            </motion.section>
          )}

          <section className="how studio-how" id="how"><div className="eyebrow dark">A SIMPLE, TRANSPARENT WORKFLOW</div><h2>Clarity in three steps.</h2><div className="how-grid"><motion.div whileHover={{y:-6}}><span>01</span><h3>Paste the request</h3><p>Start with the client's actual words. No special format needed.</p></motion.div><motion.div whileHover={{y:-6}}><span>02</span><h3>Review the gaps</h3><p>See evidence-backed requirements, ambiguous phrases and missing decisions.</p></motion.div><motion.div whileHover={{y:-6}}><span>03</span><h3>Clarify and align</h3><p>Prepare questions and an editable brief before work begins.</p></motion.div></div></section>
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
