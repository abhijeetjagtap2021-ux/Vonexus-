import { useEffect, useMemo, useState } from 'react'
import {
  SAMPLE_NOTE,
  buildInsights,
  formatClock,
  formatDay,
  loadState,
  nextSundayLabel,
  parseNote,
  saveState,
  searchMemory,
} from './lib/engine.js'

const VIEWS = [
  ['capture', 'Capture', 'Level 1'],
  ['ledger', 'Ledger', 'Level 1'],
  ['dispatch', 'Dispatch', 'Level 2'],
  ['memory', 'Memory', 'Level 3'],
  ['insights', 'Insights', 'Level 4'],
]

export default function App() {
  const [state, setState] = useState(loadState)
  const [view, setView] = useState('capture')
  const [draft, setDraft] = useState(SAMPLE_NOTE)
  const [listening, setListening] = useState(false)
  const [speechNote, setSpeechNote] = useState('')
  const [query, setQuery] = useState('Who knew about IoT sensors in October, and what did hardware cost?')
  const [asked, setAsked] = useState('')

  useEffect(() => {
    saveState(state)
  }, [state])

  const insights = useMemo(() => buildInsights(state.notes), [state.notes])
  const memory = useMemo(() => searchMemory(state.notes, asked), [state.notes, asked])
  const actions = state.notes.flatMap((note) => note.actions.map((action) => ({ ...action, note })))

  function addNote(raw) {
    const text = raw.trim()
    if (!text) return
    const note = parseNote(text)
    setState((current) => ({ ...current, notes: [note, ...current.notes] }))
    setView('ledger')
  }

  function toggleListen() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) {
      setSpeechNote('This browser has no speech recognition. Type the note, or use the sample.')
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'en-IN'
    recognition.interimResults = false
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => {
      setListening(false)
      setSpeechNote('The microphone did not return audio. You can still type the note.')
    }
    recognition.onresult = (event) => {
      const said = event.results[0][0].transcript
      setDraft(said)
      setSpeechNote('Transcript ready. Edit it, then process the note.')
    }
    recognition.start()
  }

  function runAction(action) {
    setState((current) => {
      const sent = { ...current.sent, [action.id]: new Date().toISOString() }
      const report = action.kind === 'Progress report'
        ? [`${formatDay(action.note.createdAt)} — ${action.payload}`, ...current.report]
        : current.report
      return { ...current, sent, report }
    })
  }

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="app">
      <aside className="rail">
        <div className="brand">
          <div className="mark">V</div>
          <div>
            <strong>VOXNEXUS</strong>
            <span>Personal ERP</span>
          </div>
        </div>
        <nav className="nav">
          {VIEWS.map(([id, label, level]) => (
            <button
              key={id}
              className={view === id ? 'active' : ''}
              aria-current={view === id ? 'page' : undefined}
              onClick={() => setView(id)}
            >
              <small>{level}</small>
              {label}
            </button>
          ))}
        </nav>
        <p className="rail-note">
          Notes stay in this browser. Calendar and UPI cards prepare the action. They do not send it.
        </p>
      </aside>

      <main className="stage">
        <header className="top">
          <div>
            <p className="eyebrow">{today}</p>
            <h1>{VIEWS.find(([id]) => id === view)?.[1]}</h1>
          </div>
          <p className="summary-pill">
            {state.notes.length} notes · ₹{insights.totalSpent} spent · {insights.openTasks.length} open tasks
          </p>
        </header>

        {view === 'capture' && (
          <section className="grid-2">
            <article className="card composer">
              <h2>Speak a 15-second note</h2>
              <p className="lede">English or Hinglish. One note can hold a meeting, a deadline, and a payment.</p>
              <textarea
                aria-label="Voice note"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <div className="row">
                <button type="button" className={`ghost listen ${listening ? 'live' : ''}`} onClick={toggleListen}>
                  <span className="pulse" />
                  {listening ? 'Listening…' : 'Use microphone'}
                </button>
                <button type="button" className="ghost" onClick={() => setDraft(SAMPLE_NOTE)}>
                  Use sample
                </button>
                <button type="button" className="primary" onClick={() => addNote(draft)} disabled={!draft.trim()}>
                  Process note
                </button>
              </div>
              {speechNote && <p className="meta">{speechNote}</p>}
            </article>
            <article className="card">
              <h3>What Level 1 extracts</h3>
              <div className="stack" style={{ marginTop: 14 }}>
                <div className="chip"><strong>Journal</strong><span className="meta">The raw note, kept as said.</span></div>
                <div className="chip"><strong>Tasks</strong><span className="meta">A deadline such as Friday 4 PM.</span></div>
                <div className="chip"><strong>People</strong><span className="meta">Names from “met” and “collect from”.</span></div>
                <div className="chip"><strong>Money</strong><span className="meta">Spend and amounts to collect.</span></div>
              </div>
            </article>
          </section>
        )}

        {view === 'ledger' && <Ledger notes={state.notes} />}
        {view === 'dispatch' && <Dispatch actions={actions} sent={state.sent} report={state.report} onRun={runAction} />}
        {view === 'memory' && (
          <Memory
            query={query}
            setQuery={setQuery}
            onAsk={() => setAsked(query)}
            answer={memory.answer}
            matches={memory.matches}
            asked={asked}
          />
        )}
        {view === 'insights' && <Insights insights={insights} />}
      </main>
    </div>
  )
}

function Ledger({ notes }) {
  const latest = notes[0]
  return (
    <section className="stack">
      {latest && (
        <article className="card">
          <p className="eyebrow">Latest split · {formatClock(latest.createdAt)}</p>
          <h2>{latest.summary}</h2>
          <div className="stats">
            <div className="stat"><strong>{latest.tasks.length}</strong><span>Tasks</span></div>
            <div className="stat"><strong>{latest.people.length}</strong><span>People</span></div>
            <div className="stat"><strong>₹{latest.expenses.reduce((sum, item) => sum + item.amount, 0)}</strong><span>Spent</span></div>
            <div className="stat"><strong>₹{latest.receivables.reduce((sum, item) => sum + item.amount, 0)}</strong><span>To collect</span></div>
          </div>
          <div className="chips">
            {latest.tasks.map((task) => (
              <div className="chip" key={task.title}><strong>{task.title}</strong><span className="meta">Due {task.due}</span></div>
            ))}
            {latest.people.map((person) => (
              <div className="chip" key={person.name}><strong>{person.name}</strong><span className="meta">{person.detail}</span></div>
            ))}
            {latest.receivables.map((item) => (
              <div className="chip" key={item.person}><strong>₹{item.amount} from {item.person}</strong><span className="meta">{item.reason}</span></div>
            ))}
          </div>
        </article>
      )}
      <article className="card ledger-table">
        <h3>All notes</h3>
        <table>
          <thead>
            <tr><th>When</th><th>Note</th><th>Split</th></tr>
          </thead>
          <tbody>
            {notes.map((note) => (
              <tr key={note.id}>
                <td>{formatDay(note.createdAt)}</td>
                <td>{note.summary}</td>
                <td className="meta">{note.tasks.length} tasks · {note.people.length} people · {note.expenses.length + note.receivables.length} money</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </section>
  )
}

function Dispatch({ actions, sent, report, onRun }) {
  return (
    <section className="grid-2">
      <div className="stack">
        {actions.length === 0 && <p className="empty">Process a note to prepare actions.</p>}
        {actions.map((action) => (
          <article className="action" key={action.id}>
            <header>
              <div>
                <span className="kind">{action.kind}</span>
                <h3>{action.title}</h3>
                <p className="meta">{action.detail}</p>
              </div>
              <button type="button" className="copper" onClick={() => onRun(action)} disabled={Boolean(sent[action.id])}>
                {sent[action.id] ? 'Ready' : 'Prepare'}
              </button>
            </header>
            {sent[action.id] && <pre className="payload">{action.payload}</pre>}
          </article>
        ))}
      </div>
      <article className="card">
        <h3>Progress review draft</h3>
        <p className="lede">Paragraphs appear here after you prepare a report action.</p>
        {report.length === 0 ? <p className="empty">No paragraphs yet.</p> : report.map((line) => <p key={line}>{line}</p>)}
      </article>
    </section>
  )
}

function Memory({ query, setQuery, onAsk, answer, matches, asked }) {
  return (
    <section className="stack">
      <article className="card">
        <h2>Ask the log</h2>
        <p className="lede">Search runs on the notes stored in this browser. It quotes what was logged.</p>
        <form className="search" onSubmit={(event) => { event.preventDefault(); onAsk() }}>
          <input aria-label="Memory question" value={query} onChange={(event) => setQuery(event.target.value)} />
          <button className="primary" type="submit">Search</button>
        </form>
        {asked && <div className="answer">{answer}</div>}
      </article>
      <div className="chips">
        {matches.map((note) => (
          <article className="hit" key={note.id}>
            <strong>{formatDay(note.createdAt)}</strong>
            <span className="meta">{note.raw}</span>
          </article>
        ))}
      </div>
    </section>
  )
}

function Insights({ insights }) {
  const ratioText = insights.normal > 0 && insights.exam > 0
    ? `Food delivery in the logged exam week is ₹${insights.exam}, about ${insights.ratio.toFixed(1)}× the quiet week (₹${insights.normal}).`
    : 'Log a few food expenses and an exam week to see the comparison.'

  return (
    <section className="grid-2">
      <div className="stack">
        <article className="card">
          <h2>Patterns in the log</h2>
          <p>{ratioText}</p>
          <div className="bars">
            {insights.categories.map((category) => (
              <div className="bar-row" key={category.name}>
                <span>{category.name}</span>
                <div className="track"><div className="fill" style={{ width: `${(category.amount / insights.maxCategory) * 100}%` }} /></div>
                <strong>₹{category.amount}</strong>
              </div>
            ))}
          </div>
        </article>
        <article className="card">
          <h3>Follow-ups past 30 days</h3>
          {insights.stale.length === 0 ? <p className="empty">Everyone in the log was seen recently.</p> : insights.stale.map((person) => (
            <div className="alert" key={person.name} style={{ marginTop: 10 }}>
              <strong>{person.name}</strong>
              <p className="meta">{person.days} days since {formatDay(person.lastSeen)}. {person.detail}</p>
            </div>
          ))}
        </article>
      </div>
      <article className="card">
        <p className="eyebrow">Digest · {nextSundayLabel()}</p>
        <h3>This week’s logbook</h3>
        <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="stat"><strong>{insights.thisWeek.length}</strong><span>Notes this week</span></div>
          <div className="stat"><strong>₹{insights.spentThisWeek}</strong><span>Spent this week</span></div>
        </div>
        {insights.thisWeek.length === 0 ? <p className="empty">No notes landed this week yet. Process the sample and it will show up here.</p> : (
          <ul>
            {insights.thisWeek.map((note) => <li key={note.id}>{note.summary}</li>)}
          </ul>
        )}
        <p className="meta">{insights.openTasks.length} tasks are still open across the whole log.</p>
      </article>
    </section>
  )
}
