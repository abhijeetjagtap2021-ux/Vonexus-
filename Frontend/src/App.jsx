import Calendar from "./pages/Calendar";
import LandingPage from "./LandingPage";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Activity,
  Archive,
  Bell,
  Brain,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  LayoutDashboard,
  Mic,
  MicOff,
  Plus,
  Search,
  Send,
  Sparkles,
  Wallet,
  Users,
  X,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

import {
  SAMPLE_NOTE,
  buildInsights,
  formatClock,
  formatDay,
  loadState,
  nextSundayLabel,
  parseNote,
  parseCalendarSuggestion,
  saveState,
  searchMemory,
} from "./lib/engine.js";

import "./App.css";

const VIEWS = [
  { id: "capture", label: "Capture", icon: LayoutDashboard, level: "LEVEL 1" },
  { id: "ledger", label: "Ledger", icon: Archive, level: "LEVEL 1" },
  { id: "dispatch", label: "Dispatch", icon: Send, level: "LEVEL 2" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, level: "LEVEL 2" },
  { id: "memory", label: "Memory", icon: Brain, level: "LEVEL 3" },
  { id: "insights", label: "Insights", icon: Activity, level: "LEVEL 4" },
];

export default function App() {
  const [showApp, setShowApp] = useState(false);
  const [state, setState] = useState(loadState);
  const [view, setView] = useState("capture");
  const [pendingCalendarEvent, setPendingCalendarEvent] = useState(null);

  const [draft, setDraft] = useState(SAMPLE_NOTE);
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState("");

  const recognitionRef = useRef(null);

  const [query, setQuery] = useState(
    "Who knew about IoT sensors in October, and what did hardware cost?"
  );
  const [asked, setAsked] = useState("");

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  const insights = useMemo(
    () => buildInsights(state.notes),
    [state.notes]
  );

  const memory = useMemo(
    () => searchMemory(state.notes, asked),
    [state.notes, asked]
  );

  const actions = state.notes.flatMap((note) =>
    note.actions.map((action) => ({ ...action, note }))
  );

 function addNote(raw) {
  const text = raw.trim();

  if (!text) return;

  const note = parseNote(text);
  const calendarSuggestion = parseCalendarSuggestion(text);

  setState((current) => ({
    ...current,
    notes: [note, ...current.notes],
  }));

  setDraft("");
  setSpeechNote("");

  if (calendarSuggestion) {
    setPendingCalendarEvent(calendarSuggestion);
    setView("calendar");
  } else {
    setView("ledger");
  }
}

  function toggleListen() {
    if (recognitionRef.current && listening) {
      recognitionRef.current.stop();
      return;
    }

    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!Recognition) {
      setSpeechNote(
        "Speech recognition is unavailable in this browser. You can type your note instead."
      );
      return;
    }

    const recognition = new Recognition();

    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = true;

    recognitionRef.current = recognition;

    const startingDraft = draft.trim();

    recognition.onstart = () => {
      setListening(true);
      setSpeechNote("Listening... Speak naturally.");
    };

    recognition.onresult = (event) => {
      let transcript = "";

      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }

      const updatedDraft = [startingDraft, transcript.trim()]
        .filter(Boolean)
        .join(" ");

      setDraft(updatedDraft);
      setSpeechNote("Live transcription is active.");
    };

    recognition.onerror = (event) => {
      setListening(false);
      recognitionRef.current = null;

      if (event.error === "not-allowed") {
        setSpeechNote(
          "Microphone permission denied. Please allow microphone access in your browser."
        );
      } else if (event.error === "no-speech") {
        setSpeechNote("No speech detected. Please try speaking again.");
      } else {
        setSpeechNote(
          "Something went wrong with the microphone. Please try again."
        );
      }
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;

      setSpeechNote(
        "Recording stopped. Review your transcript and process your note."
      );
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setSpeechNote("Could not start the microphone. Please try again.");
    }
  }

  function stopListening() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }

  function runAction(action) {
    setState((current) => {
      const sent = {
        ...current.sent,
        [action.id]: new Date().toISOString(),
      };

      const report =
        action.kind === "Progress report"
          ? [
              `${formatDay(action.note.createdAt)} — ${action.payload}`,
              ...current.report,
            ]
          : current.report;

      return { ...current, sent, report };
    });
  }

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const currentView = VIEWS.find((item) => item.id === view);

  if (!showApp) {
    return <LandingPage onLaunch={() => setShowApp(true)} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <Activity size={23} strokeWidth={2.5} />
          </div>

          <div className="brand-copy">
            <strong>VOXNEXUS</strong>
            <span>PERSONAL ERP</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {VIEWS.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? "active" : ""}`}
                onClick={() => setView(item.id)}
                aria-current={view === item.id ? "page" : undefined}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {view === item.id && (
                  <ChevronRight size={16} className="nav-chevron" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon">
              <Sparkles size={17} />
            </div>

            <strong>Your personal workspace</strong>

            <p>
              Your notes stay in this browser. Dispatch prepares actions but
              never sends them automatically.
            </p>
          </div>

          <div className="sidebar-profile">
            <div className="profile-avatar">V</div>

            <div>
              <strong>My Workspace</strong>
              <span>Personal account</span>
            </div>

            <div className="online-dot" />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{currentView?.label}</strong>
          </div>

          <div className="topbar-right">
            <div className="date-display">
              <CalendarDays size={16} />
              <span>{today}</span>
            </div>

            <div className="topbar-divider" />

            <div className="notification-button" title="Notifications">
              <Bell size={19} />
              <span />
            </div>

            <div className="top-avatar">V</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">YOUR PERSONAL COMMAND CENTRE</p>

              <h1>
                {view === "capture" ? "Good to see you." : currentView?.label}
              </h1>

              <p className="page-subtitle">
                {view === "capture" &&
                  "Capture your thoughts. Let VoxNexus organise the rest."}

                {view === "ledger" &&
                  "Everything you have captured, organised in one place."}

                {view === "dispatch" &&
                  "Your prepared actions and progress reports."}

                {view === "calendar" &&
                  "Manage your schedule and upcoming events."}

                {view === "memory" &&
                  "Find information from the notes you have saved."}

                {view === "insights" &&
                  "A clearer picture of your activity and spending."}
              </p>
            </div>

            {view !== "capture" && (
              <button
                className="button button-primary"
                onClick={() => setView("capture")}
              >
                <Plus size={17} />
                New note
              </button>
            )}
          </div>

          <section className="overview-stats">
            <StatCard
              icon={FileText}
              label="Total notes"
              value={state.notes.length}
              detail="Saved in your workspace"
            />

            <StatCard
              icon={Wallet}
              label="Total spent"
              value={`₹${insights.totalSpent}`}
              detail="Across all recorded notes"
            />

            <StatCard
              icon={CheckCircle2}
              label="Open tasks"
              value={insights.openTasks.length}
              detail="Tasks to follow up"
            />

            <StatCard
              icon={Clock3}
              label="This week"
              value={insights.thisWeek.length}
              detail="Notes captured this week"
            />
          </section>

          {view === "capture" && (
            <Capture
              draft={draft}
              setDraft={setDraft}
              listening={listening}
              speechNote={speechNote}
              onListen={toggleListen}
              onStop={stopListening}
              onSample={() => {
                stopListening();
                setDraft(SAMPLE_NOTE);
                setSpeechNote("");
              }}
              onProcess={() => {
                stopListening();
                addNote(draft);
              }}
            />
          )}

          {view === "ledger" && <Ledger notes={state.notes} />}

          {view === "dispatch" && (
            <Dispatch
              actions={actions}
              sent={state.sent}
              report={state.report}
              onRun={runAction}
            />
          )}

          {view === "memory" && (
            <Memory
              query={query}
              setQuery={setQuery}
              onAsk={() => setAsked(query)}
              answer={memory.answer}
              matches={memory.matches}
              asked={asked}
            />
          )}

          {view === "insights" && <Insights insights={insights} />}

          {view === "calendar" && (
  <Calendar
    suggestedEvent={pendingCalendarEvent}
    onSuggestionHandled={() => setPendingCalendarEvent(null)}
  />
)}
        </div>
      </main>
    </div>
  );
}

// Reusable statistics card.
function StatCard({ icon: Icon, label, value, detail }) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>

        <div className="stat-icon">
          <Icon size={19} />
        </div>
      </div>

      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  );
}

// Capture page with voice input.
function Capture({
  draft,
  setDraft,
  listening,
  speechNote,
  onListen,
  onStop,
  onSample,
  onProcess,
}) {
  return (
    <section className="capture-layout">
      <article className="panel capture-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">QUICK CAPTURE</span>
            <h2>What's on your mind?</h2>
            <p>Speak naturally. VoxNexus will organise the details for you.</p>
          </div>

          <div className="panel-heading-icon">
            <Mic size={21} />
          </div>
        </div>

        <label className="field-label" htmlFor="note-draft">
          YOUR NOTE
        </label>

        <textarea
          id="note-draft"
          className="note-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="For example: Met Rahul today. Need to pay ₹2,000 for the hardware by Friday..."
        />

        <div className="capture-footer">
          <div className="capture-tools">
            <button
              type="button"
              className={`button button-secondary ${
                listening ? "listening" : ""
              }`}
              onClick={onListen}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
              {listening ? "Stop recording" : "Voice input"}
            </button>

            <button
              type="button"
              className="text-button"
              onClick={onSample}
            >
              Use sample
            </button>
          </div>

          <button
            type="button"
            className="button button-primary"
            onClick={onProcess}
            disabled={!draft.trim()}
          >
            <Sparkles size={17} />
            Process note
          </button>
        </div>

        {speechNote && (
          <p className="feedback-message" aria-live="polite">
            {speechNote}
          </p>
        )}
      </article>

      <div className="capture-side">
        <article className="panel extraction-panel">
          <div className="section-kicker">INTELLIGENT ORGANISATION</div>

          <h3>One note. Multiple insights.</h3>

          <p className="panel-description">
            Your note is separated into useful information automatically.
          </p>

          <div className="extraction-list">
            <Extraction
              icon={FileText}
              title="Journal"
              detail="Your original note, preserved."
            />

            <Extraction
              icon={CheckCircle2}
              title="Tasks"
              detail="Deadlines and things to do."
            />

            <Extraction
              icon={Users}
              title="People"
              detail="Names and important connections."
            />

            <Extraction
              icon={Wallet}
              title="Money"
              detail="Expenses and amounts to collect."
            />
          </div>
        </article>

        <article className="mini-tip">
          <div className="mini-tip-icon">
            <Sparkles size={18} />
          </div>

          <div>
            <strong>Make it natural</strong>
            <p>
              English or Hinglish works. Just write or speak as you normally
              would.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}

function Extraction({ icon: Icon, title, detail }) {
  return (
    <div className="extraction-item">
      <div className="extraction-icon">
        <Icon size={18} />
      </div>

      <div>
        <strong>{title}</strong>
        <span>{detail}</span>
      </div>

      <CheckCircle2 size={16} className="extraction-check" />
    </div>
  );
}

// Ledger page.
function Ledger({ notes }) {
  const latest = notes[0];

  return (
    <section className="content-stack">
      {latest && (
        <article className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">
                LATEST ENTRY · {formatClock(latest.createdAt)}
              </span>

              <h2>{latest.summary}</h2>
            </div>

            <div className="status-badge">
              <CheckCircle2 size={14} /> Processed
            </div>
          </div>

          <div className="ledger-stats">
            <MiniStat label="Tasks" value={latest.tasks.length} />
            <MiniStat label="People" value={latest.people.length} />

            <MiniStat
              label="Spent"
              value={`₹${latest.expenses.reduce(
                (sum, item) => sum + item.amount,
                0
              )}`}
            />

            <MiniStat
              label="To collect"
              value={`₹${latest.receivables.reduce(
                (sum, item) => sum + item.amount,
                0
              )}`}
            />
          </div>

          <div className="chips">
            {latest.tasks.map((task, index) => (
              <div className="data-chip" key={`${task.title}-${index}`}>
                <CheckCircle2 size={16} />
                <div>
                  <strong>{task.title}</strong>
                  <span>Due {task.due}</span>
                </div>
              </div>
            ))}

            {latest.people.map((person, index) => (
              <div className="data-chip" key={`${person.name}-${index}`}>
                <Users size={16} />
                <div>
                  <strong>{person.name}</strong>
                  <span>{person.detail}</span>
                </div>
              </div>
            ))}

            {latest.receivables.map((item, index) => (
              <div className="data-chip" key={`${item.person}-${index}`}>
                <Wallet size={16} />
                <div>
                  <strong>
                    ₹{item.amount} from {item.person}
                  </strong>
                  <span>{item.reason}</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      )}

      <article className="panel">
        <div className="panel-heading table-heading">
          <div>
            <span className="section-kicker">YOUR RECORDS</span>
            <h2>All notes</h2>
          </div>

          <span className="record-count">{notes.length} records</span>
        </div>

        {notes.length === 0 ? (
          <EmptyState
            title="No notes yet"
            detail="Capture your first note to see it here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>NOTE</th>
                  <th>EXTRACTED DATA</th>
                </tr>
              </thead>

              <tbody>
                {notes.map((note) => (
                  <tr key={note.id}>
                    <td className="table-date">
                      {formatDay(note.createdAt)}
                    </td>

                    <td className="table-note">{note.summary}</td>

                    <td>
                      <span className="table-meta">
                        {note.tasks.length} tasks · {note.people.length} people
                        · {note.expenses.length + note.receivables.length} money
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="ledger-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Dispatch page.
function Dispatch({ actions, sent, report, onRun }) {
  return (
    <section className="two-column-layout">
      <div className="content-stack">
        <div className="section-heading">
          <div>
            <span className="section-kicker">READY TO PREPARE</span>
            <h2>Suggested actions</h2>
          </div>

          <span className="record-count">{actions.length} actions</span>
        </div>

        {actions.length === 0 ? (
          <EmptyState
            title="No actions to dispatch"
            detail="There are no actions available for dispatch at this time."
          />
        ) : (
          <div className="action-list">
            {actions.map((action) => (
              <article className="action-card" key={action.id}>
                <div className="action-card-heading">
                  <div>
                    <span className="action-kind">{action.kind}</span>
                    <h3>{action.title}</h3>
                    <p>{action.detail}</p>
                  </div>

                  <button
                    type="button"
                    className={`button ${
                      sent[action.id] ? "button-complete" : "button-primary"
                    }`}
                    onClick={() => onRun(action)}
                    disabled={Boolean(sent[action.id])}
                  >
                    {sent[action.id] ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <Send size={16} />
                    )}

                    {sent[action.id] ? "Prepared" : "Prepare"}
                  </button>
                </div>

                {sent[action.id] && (
                  <pre className="payload-box">{action.payload}</pre>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <article className="panel report-panel">
        <div className="report-icon">
          <FileText size={20} />
        </div>

        <span className="section-kicker">YOUR SUMMARY</span>
        <h2>Progress review</h2>

        <p className="panel-description">
          Your prepared progress report paragraphs appear here.
        </p>

        {report.length === 0 ? (
          <EmptyState
            title="Nothing to report yet"
            detail="Prepare a progress report action to see it here."
          />
        ) : (
          <div className="report-lines">
            {report.map((line, index) => (
              <p key={`${line}-${index}`}>{line}</p>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}

// Memory page.
function Memory({ query, setQuery, onAsk, answer, matches, asked }) {
  return (
    <section className="content-stack">
      <article className="panel memory-panel">
        <div className="memory-hero-icon">
          <Brain size={25} />
        </div>

        <span className="section-kicker">YOUR PERSONAL KNOWLEDGE BASE</span>
        <h2>Ask your memory.</h2>

        <p className="panel-description">
          Search through your saved notes and find the details you need.
        </p>

        <form
          className="memory-search"
          onSubmit={(event) => {
            event.preventDefault();
            onAsk();
          }}
        >
          <Search size={19} />

          <input
            aria-label="Memory question"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ask something about your notes..."
          />

          {query && (
            <button
              type="button"
              className="clear-search"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}

          <button className="button button-primary" type="submit">
            Search
          </button>
        </form>

        {asked && (
          <div className="memory-answer">
            <div className="answer-label">
              <Sparkles size={15} /> MEMORY RESULT
            </div>

            <p>{answer}</p>
          </div>
        )}
      </article>

      <div className="section-heading">
        <div>
          <span className="section-kicker">MATCHING RECORDS</span>
          <h2>Relevant notes</h2>
        </div>

        <span className="record-count">{matches.length} matches</span>
      </div>

      {matches.length === 0 ? (
        <EmptyState
          title="No matching notes"
          detail="Try another question or capture more notes."
        />
      ) : (
        <div className="memory-results">
          {matches.map((note) => (
            <article className="memory-result" key={note.id}>
              <div className="memory-result-icon">
                <FileText size={18} />
              </div>

              <div>
                <strong>{formatDay(note.createdAt)}</strong>
                <p>{note.raw}</p>
              </div>

              <ChevronRight size={17} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

// Insights dashboard.
function Insights({ insights }) {
  const comparison = insights.normal > 0
    ? Math.round(insights.ratio * 100)
    : 0;

  return (
    <section className="content-stack">
      <div className="section-heading">
        <div>
          <span className="section-kicker">YOUR ACTIVITY</span>
          <h2>Workspace insights</h2>
        </div>

        <span className="record-count">
          {insights.thisWeek.length} notes this week
        </span>
      </div>

      <div className="insights-grid">
        <article className="panel insight-card">
          <div className="insight-card-heading">
            <span className="section-kicker">TOTAL SPENDING</span>
            <div className="stat-icon">
              <Wallet size={19} />
            </div>
          </div>

          <h2>₹{insights.totalSpent}</h2>
          <p className="panel-description">Across all your recorded expenses.</p>
        </article>

        <article className="panel insight-card">
          <div className="insight-card-heading">
            <span className="section-kicker">THIS WEEK</span>
            <div className="stat-icon">
              <CalendarDays size={19} />
            </div>
          </div>

          <h2>{insights.thisWeek.length}</h2>
          <p className="panel-description">Notes captured this week.</p>
        </article>

        <article className="panel insight-card">
          <div className="insight-card-heading">
            <span className="section-kicker">OPEN TASKS</span>
            <div className="stat-icon">
              <CheckCircle2 size={19} />
            </div>
          </div>

          <h2>{insights.openTasks.length}</h2>
          <p className="panel-description">Tasks waiting for follow-up.</p>
        </article>

        <article className="panel insight-card">
          <div className="insight-card-heading">
            <span className="section-kicker">PEOPLE TO RECONNECT</span>
            <div className="stat-icon">
              <Users size={19} />
            </div>
          </div>

          <h2>{insights.stale.length}</h2>
          <p className="panel-description">People not mentioned in at least 30 days.</p>
        </article>
      </div>

      <div className="two-column-layout">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">SPENDING BREAKDOWN</span>
              <h2>Expenses by category</h2>
            </div>

            <Wallet size={20} />
          </div>

          {insights.categories.length === 0 ? (
            <EmptyState
              title="No expenses recorded"
              detail="Your expense breakdown will appear here after you capture notes containing spending."
            />
          ) : (
            <div className="category-list">
              {insights.categories.map((category) => (
                <div className="category-item" key={category.name}>
                  <div className="category-item-heading">
                    <strong>{category.name}</strong>
                    <span>₹{category.amount}</span>
                  </div>

                  <div className="category-track">
                    <div
                      className="category-fill"
                      style={{
                        width: `${Math.min(
                          (category.amount / insights.maxCategory) * 100,
                          100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">WEEKLY COMPARISON</span>
              <h2>Food spending</h2>
            </div>

            {insights.ratio > 1 ? (
              <ArrowUpRight size={20} />
            ) : (
              <ArrowDownRight size={20} />
            )}
          </div>

          <div className="comparison-values">
            <div>
              <span>Normal week</span>
              <strong>₹{insights.normal}</strong>
            </div>

            <div>
              <span>Exam week</span>
              <strong>₹{insights.exam}</strong>
            </div>
          </div>

          <p className="panel-description">
            {insights.normal > 0
              ? `Exam-week food spending is ${comparison}% of normal-week spending.`
              : "Capture normal-week expenses to compare spending."}
          </p>

          {insights.normal > 0 && (
            <div className="category-track">
              <div
                className="category-fill"
                style={{
                  width: `${Math.min(comparison, 100)}%`,
                }}
              />
            </div>
          )}
        </article>
      </div>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">FOLLOW-UP REMINDERS</span>
            <h2>People to reconnect with</h2>
          </div>

          <Users size={20} />
        </div>

        {insights.stale.length === 0 ? (
          <EmptyState
            title="You're up to date"
            detail="No contacts have been inactive for 30 days or more."
          />
        ) : (
          <div className="memory-results">
            {insights.stale.map((person) => (
              <div className="memory-result" key={person.name}>
                <div className="memory-result-icon">
                  <Users size={18} />
                </div>

                <div>
                  <strong>{person.name}</strong>
                  <p>
                    {person.detail || "Mentioned in your notes"} · Last seen{" "}
                    {person.days} days ago
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">TASK OVERVIEW</span>
            <h2>Open tasks</h2>
          </div>

          <span className="record-count">
            {insights.openTasks.length} pending
          </span>
        </div>

        {insights.openTasks.length === 0 ? (
          <EmptyState
            title="No open tasks"
            detail="Tasks extracted from your notes will appear here."
          />
        ) : (
          <div className="extraction-list">
            {insights.openTasks.map((task, index) => (
              <div className="extraction-item" key={`${task.title}-${index}`}>
                <div className="extraction-icon">
                  <CheckCircle2 size={18} />
                </div>

                <div>
                  <strong>{task.title}</strong>
                  <span>Due {task.due}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      <p className="panel-description">
        Next weekly review: {nextSundayLabel()}
      </p>
    </section>
  );
}

// Reusable empty state.
function EmptyState({ title, detail }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <FileText size={22} />
      </div>

      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}