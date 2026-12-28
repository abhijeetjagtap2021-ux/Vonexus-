import {
  createCalendarEvent,
  getCalendarEvents,
  saveLogToDatabase,
  transcribeAudio,
  understandText,
  updateCalendarEvent,
} from "./services/api";
import Calendar from "./pages/Calendar";
import LandingPage from "./LandingPage";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import VoiceRecorder from "./components/VoiceRecorder";
import TranscriptPreview from "./components/TranscriptPreview";
import { ActionDraft, BackupTools, Dialog, LedgerTools, NoteReview, TasksPage } from "./components/WorkspaceControls";
import WorkspaceButton from "./components/WorkspaceButton";
import EmptyState from "./components/EmptyState";
import StatusBadge from "./components/StatusBadge";
import { actionsForNote, dateKey, isOverdue, readEvents, searchWorkspace, workspaceTasks } from "./lib/workspace";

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
  Plus,
  Search,
  Send,
  Sparkles,
  Wallet,
  Users,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Settings,
  Menu,
  Moon,
  Sun,
} from "lucide-react";

import {
  SAMPLE_NOTE,
  isStoredState,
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
import "./Workspace.css";
import "./Theme.css";
import "./Interactions.css";
import "./Polish.css";
import PagePreview from "./components/PagePreview";
import {
  ButtonMenu,
  DragTiltGrid,
  ElasticPull,
  GlidingTabs,
  LiquidHeart,
  ProgressButton,
  SearchUnroll,
  SkeletonHandoff,
  SquashToggle,
} from "./components/Interactions";

const VIEWS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, level: "LEVEL 1" },
  { id: "capture", label: "Capture", icon: Mic, level: "LEVEL 1" },
  { id: "tasks", label: "Tasks", icon: CheckCircle2, level: "LEVEL 1" },
  { id: "ledger", label: "Ledger", icon: Wallet, level: "LEVEL 1" },
  { id: "dispatch", label: "Dispatch", icon: Send, level: "LEVEL 2" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, level: "LEVEL 2" },
  { id: "memory", label: "Memory", icon: Brain, level: "LEVEL 3" },
  { id: "insights", label: "Insights", icon: Activity, level: "LEVEL 4" },
  { id: "settings", label: "Workspace", icon: Settings, level: "LEVEL 4" },
];

export default function App() {
  const [showApp, setShowApp] = useState(false);
  const [state, setState] = useState(loadState);
  const [view, setView] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("voxnexus-theme") === "dark" ? "dark" : "light"; } catch { return "light"; }
  });
  const themeTransition = useRef(null);
  function changeTheme(isDark) {
    const nextTheme = isDark ? "dark" : "light";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    themeTransition.current?.skipTransition();
    if (!document.startViewTransition || reducedMotion) {
      setTheme(nextTheme);
      return;
    }
    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(nextTheme));
    });
    themeTransition.current = transition;
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).finally(() => {
      if (themeTransition.current === transition) themeTransition.current = null;
    });
  }
  const [pendingCalendarEvent, setPendingCalendarEvent] = useState(null);
  const [events, setEvents] = useState(readEvents);
  const [review, setReview] = useState(null);
  const [dialog, setDialog] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [focusTarget, setFocusTarget] = useState(null);
  const [notice, setNotice] = useState("");
  const [lastDeleted, setLastDeleted] = useState(null);
  const [range, setRange] = useState(() => {
    try { return ["Day", "Week", "Month"].includes(localStorage.getItem("voxnexus-range")) ? localStorage.getItem("voxnexus-range") : "Week"; } catch { return "Week"; }
  });
  const [hiddenWidgets, setHiddenWidgets] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem("voxnexus-widgets") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
  });
  const [favorites, setFavorites] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem("voxnexus-favorites") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
  });
  const [widgetOrder, setWidgetOrder] = useState(() => {
    const defaults = ["Expenses", "Tasks", "Receivables", "Notes"];
    try {
      const value = JSON.parse(localStorage.getItem("voxnexus-widget-order") || "[]");
      return Array.isArray(value) && value.length === 4 ? value : defaults;
    } catch { return defaults; }
  });
  const [memoryLoading, setMemoryLoading] = useState(false);

 const [draft, setDraft] = useState(() => {
   try { return localStorage.getItem("voxnexus-draft") || ""; } catch { return ""; }
 });
const [audioBlob, setAudioBlob] = useState(null);
const [recordingStatus, setRecordingStatus] = useState(
  "No audio recorded yet."
);
const [transcript, setTranscript] = useState("");
  const [query, setQuery] = useState(
    "Who knew about IoT sensors in October, and what did hardware cost?"
  );
  const [asked, setAsked] = useState("");

  useEffect(() => {
    if (!saveState(state)) setNotice("Workspace changes could not be saved in this browser.");
  }, [state]);
  useEffect(() => {
    try { localStorage.setItem("voxnexus-theme", theme); } catch { /* preference remains in memory */ }
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    async function loadCalendarEvents() {
      try {
        const savedEvents = await getCalendarEvents();
        if (cancelled) return;

        if (savedEvents.length === 0 && events.length > 0) {
          const migratedEvents = await Promise.all(
            events.map(({ title, date, time, reminder, reminderSent }) =>
              createCalendarEvent({ title, date, time, reminder, reminderSent })
            )
          );
          if (!cancelled) setEvents(migratedEvents);
        } else {
          setEvents(savedEvents);
        }
      } catch (error) {
        if (!cancelled) {
          setNotice(`Unable to load calendar events from backend: ${error.message}`);
        }
      }
    }

    loadCalendarEvents();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("voxnexus-events", JSON.stringify(events));
    } catch { setNotice("Unable to save calendar changes in this browser."); }
  }, [events]);
  useEffect(() => {
    try { localStorage.setItem("voxnexus-draft", draft); } catch { /* draft remains in memory */ }
  }, [draft]);
  useEffect(() => {
    try {
      localStorage.setItem("voxnexus-range", range);
      localStorage.setItem("voxnexus-widgets", JSON.stringify(hiddenWidgets));
      localStorage.setItem("voxnexus-favorites", JSON.stringify(favorites));
      localStorage.setItem("voxnexus-widget-order", JSON.stringify(widgetOrder));
    } catch { /* preferences remain in memory */ }
  }, [range, hiddenWidgets, favorites, widgetOrder]);
  useEffect(() => {
    function onKey(event) {
      if (showApp && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showApp]);
  useEffect(() => {
    if (!focusTarget) return;
    const frame = requestAnimationFrame(() => document.getElementById(focusTarget.target)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [focusTarget, view]);

  function openResult(result) {
    setFocusTarget({ ...result });
    setView(result.view);
    setDialog("");
    setSearchOpen(false);
    setGlobalQuery("");
  }

  function toggleFavorite(noteId) {
    setFavorites((current) =>
      current.includes(noteId) ? current.filter((id) => id !== noteId) : [noteId, ...current]
    );
  }

  function handleWorkspaceSync() {
    setState((current) => ({ ...current }));
    setNotice("Workspace synced.");
  }

  function handleMemoryAsk() {
    setMemoryLoading(true);
    setAsked(query);
    setTimeout(() => setMemoryLoading(false), 340);
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => { setNotice(""); setLastDeleted(null); }, 7000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    function check() {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const now = Date.now();
      const due = events.filter((event) => {
        const start = new Date(event.date + "T" + event.time).getTime();
        return event.reminder > 0 && !event.reminderSent && now >= start - event.reminder * 60000 && now < start;
      });
      if (!due.length) return;
      due.forEach((event) => {
        try { new Notification("VoxNexus Reminder", { body: event.title + " is coming up." }); } catch { /* browser may not support desktop notifications */ }
      });
      setEvents((current) => current.map((event) => due.some((item) => item.id === event.id) ? { ...event, reminderSent: true } : event));
      Promise.all(
        due.map((event) =>
          updateCalendarEvent(event.id, { ...event, reminderSent: true })
        )
      ).catch((error) => {
        setNotice(`Unable to save reminder status: ${error.message}`);
      });
    }
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [events]);

 async function handleRecordingComplete(blob) {
  setAudioBlob(blob);
  setTranscript("");

  setRecordingStatus("Sending audio for transcription...");

  try {
    const result = await transcribeAudio(blob);

    setTranscript(result.transcript || "");
    setRecordingStatus("Transcription completed successfully!");
  } catch (error) {
    console.error("Transcription error:", error);

    setRecordingStatus(
      "Transcription failed. Please check the backend connection."
    );
  }
}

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

  function noteFromGemini(raw, result) {
    const createdAt = new Date().toISOString();
    const people = [];
    const expenses = [];
    const receivables = [];
    const tasks = [];
    let suggestedEvent = null;

    function addUniquePerson(name, detail) {
      const clean = (name || "").trim();
      if (!clean) return;
      const existing = people.find(
        (person) => person.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        if (detail && !existing.detail.includes(detail)) {
          existing.detail = `${existing.detail} · ${detail}`.trim();
        }
        return;
      }
      people.push({ name: clean, detail: detail || "Mentioned in a note" });
    }

    for (const item of result.items || []) {
      if (item.type === "task" && item.title?.trim()) {
        tasks.push({
          title: item.title.trim(),
          due: item.date || "This week",
          date: item.date || "",
          status: "open",
        });
        if (item.person) addUniquePerson(item.person, `Task: ${item.title}`);
      } else if (item.type === "expense" && Number(item.amount) > 0) {
        expenses.push({
          amount: Number(item.amount),
          description: item.title?.trim() || "Expense",
          category: item.category || "General",
        });
        if (item.person) addUniquePerson(item.person, item.title);
      } else if (
        (item.type === "money_to_collect" || item.type === "payment_to_make") &&
        Number(item.amount) > 0
      ) {
        const personName = item.person?.trim() || "Someone";
        receivables.push({
          person: personName,
          amount: Number(item.amount),
          reason: item.title?.trim() || "Pending payment",
          kind: item.type,
        });
        addUniquePerson(
          personName,
          item.type === "money_to_collect"
            ? `Owes ₹${item.amount}`
            : `Pay ₹${item.amount}`
        );
      } else if (item.type === "contact" && item.person) {
        addUniquePerson(item.person, item.title);
      } else if (item.type === "event") {
        if (item.person) addUniquePerson(item.person, `Event: ${item.title}`);
        if (item.date && !suggestedEvent) {
          suggestedEvent = {
            title: item.title?.trim() || "New event",
            date: item.date,
            time: item.time || "09:00",
            reminder: 15,
          };
        }
      }
    }

    const note = {
      id: `${createdAt}-${raw.slice(0, 24)}`,
      raw: raw.trim(),
      createdAt,
      weekKind: "live",
      summary: raw.trim().length > 160 ? `${raw.trim().slice(0, 157)}…` : raw.trim(),
      suggestion: "",
      people,
      expenses,
      receivables,
      tasks,
      actions: [],
      suggestedEvent,
    };
    note.actions = actionsForNote(note);
    return note;
  }

  async function beginReview(raw) {
    if (!raw.trim()) return;
    setNotice("Asking Gemini to understand your note...");
    try {
      const result = await understandText(raw, false);
      if (result.intent === "QUERY") {
        setQuery(raw.trim());
        setAsked(raw.trim());
        setView("memory");
        setNotice("That sounded like a question — opened Memory.");
        return;
      }
      setNotice("");
      setReview({ note: noteFromGemini(raw, result), existing: false });
    } catch (error) {
      console.error("Gemini error:", error);
      setNotice("Backend offline — used basic local parser instead.");
      setReview({ note: parseNote(raw), existing: false });
    }
  }

  async function saveReview(edited) {
    const note = { ...edited, actions: actionsForNote(edited) };
    const isNew = !review.existing;
    setState((current) => ({
      ...current,
      notes: isNew
        ? [note, ...current.notes]
        : current.notes.map((item) => (item.id === note.id ? note : item)),
    }));
    if (isNew) setDraft("");
    const suggestion =
      isNew && (note.suggestedEvent || parseCalendarSuggestion(note.raw));
    setReview(null);

    if (isNew) {
      try {
        await saveLogToDatabase(note);
        setNotice("Note saved to SQLite database!");
      } catch (error) {
        setNotice(`Saved locally only (backend error: ${error.message})`);
      }
    } else {
      setNotice("Note updated.");
    }

    if (suggestion) {
      setPendingCalendarEvent(suggestion);
      setView("calendar");
    } else setView("ledger");
  }
  function updateTask(noteId, index, changes) {
    setState((current) => ({ ...current, notes: current.notes.map((note) => note.id !== noteId ? note : {
      ...note, tasks: note.tasks.map((task, i) => i === index ? { ...task, ...changes } : task),
    }) }));
    setNotice("Task updated.");
  }

  function deleteNote(noteId) {
    const note = state.notes.find((item) => item.id === noteId);
    if (!note) return;
    setLastDeleted(note);
    setState((current) => ({ ...current, notes: current.notes.filter((item) => item.id !== noteId) }));
    setNotice("Note deleted. You can undo this change.");
  }

  function scheduleTask(task) {
    const tomorrow = dateKey(new Date(Date.now() + 86400000));
    const proposed = task.date && new Date(task.date + "T09:00:00").getTime() > Date.now() ? task.date : tomorrow;
    setPendingCalendarEvent({ title: task.title, date: proposed, time: "09:00", reminder: 15 });
    setView("calendar");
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

      const notes = current.notes.map((note) => note.id !== action.note.id ? note : {
        ...note, actions: note.actions.map((item) => item.id === action.id ? { ...item, payload: action.payload } : item),
      });
      return { ...current, sent, report, notes };
    });
  }

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const currentView = VIEWS.find((item) => item.id === view);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = showApp
      ? `${currentView?.label || "Workspace"} — VoxNexus`
      : "VoxNexus — Personal Intelligence Workspace";
  }, [showApp, currentView]);

  if (!showApp) {
    return <LandingPage onLaunch={() => setShowApp(true)} />;
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <aside className={`sidebar ${menuOpen ? "menu-open" : ""}`}>
        <button className="workspace-menu-toggle" aria-label="Toggle workspace navigation" aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}><Menu size={20} /></button>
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

        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <GlidingTabs
            orientation="vertical"
            ariaLabel="Workspace navigation"
            items={VIEWS}
            activeId={view}
            onChange={(id) => { setView(id); setMenuOpen(false); }}
            renderItem={(item, active) => {
              const Icon = item.icon;
              return (
                <>
                  <Icon size={19} aria-hidden="true" />
                  <span>{item.label}</span>
                  {active && <ChevronRight size={16} className="nav-chevron" aria-hidden="true" />}
                </>
              );
            }}
          />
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
            <SquashToggle
              checked={theme === "dark"}
              onChange={changeTheme}
              className="theme-switch"
              smooth
              ariaLabel={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onIcon={<Moon size={11} aria-hidden="true" />}
              offIcon={<Sun size={11} aria-hidden="true" />}
            />
            <SearchUnroll
              open={searchOpen}
              onOpenChange={setSearchOpen}
              value={globalQuery}
              onChange={setGlobalQuery}
              results={globalQuery.trim() ? searchWorkspace(state.notes, state.transactions || [], events, globalQuery) : []}
              onSelectResult={openResult}
            />
            <div className="date-display">
              <CalendarDays size={16} />
              <span>{today}</span>
            </div>

            <div className="topbar-divider" />

            <button className="notification-button" title="Notifications" aria-label="Open notifications" onClick={() => setDialog("notifications")}>
              <Bell size={19} />
              <span />
            </button>

            <div className="top-avatar">V</div>
          </div>
        </header>

        <ElasticPull onRefresh={handleWorkspaceSync}>
        <div className="page-content">
          <div className="page-heading">
            <div className="page-heading-main">
              <PagePreview view={view} />
              <div className="page-heading-copy">
                <p className="eyebrow">YOUR PERSONAL COMMAND CENTRE</p>

                <h1>
                  {view === "dashboard"
                    ? "Good to see you."
                    : currentView?.label}
                </h1>

                <p className="page-subtitle">
                  {view === "dashboard" &&
                    "Welcome to your personal command centre. Here's what's happening today."}

                  {view === "capture" &&
                    "Capture your thoughts. Let VoxNexus organise the rest."}

                  {view === "tasks" &&
                    "Track pending follow-ups, deadlines, and priority tasks."}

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

                  {view === "settings" &&
                    "Back up, export, or restore your local browser workspace."}
                </p>
              </div>
            </div>

            {view !== "capture" && (
              <div className="page-heading-actions">
                <ButtonMenu
                triggerLabel="New note"
                triggerIcon={Plus}
                align="right"
                items={[
                  {
                    id: "quick-capture",
                    label: "Capture note",
                    detail: "Voice or text quick entry",
                    icon: Mic,
                    onSelect: () => setView("capture"),
                  },
                  {
                    id: "quick-transaction",
                    label: "Add transaction",
                    detail: "Record expense or income",
                    icon: Wallet,
                    onSelect: () => setView("ledger"),
                  },
                  {
                    id: "quick-calendar",
                    label: "Schedule event",
                    detail: "Add reminder to calendar",
                    icon: CalendarDays,
                    onSelect: () => setView("calendar"),
                  },
                  {
                    id: "quick-memory",
                    label: "Ask memory",
                    detail: "Search past notes & people",
                    icon: Brain,
                    onSelect: () => setView("memory"),
                  },
                ]}
              />
              </div>
            )}
          </div>

          <div className="page-view" key={view}>
        {view === "dashboard" && (
  <Dashboard
    notes={state.notes}
    insights={insights}
    onNavigate={setView}
    onOpenSection={(target) => openResult({ view: "ledger", target })}
    onOpenEvent={(id) => openResult({ view: "calendar", target: "event-" + id })}
    events={events}
    transactions={state.transactions || []}
    range={range}
    setRange={setRange}
    hiddenWidgets={hiddenWidgets}
    setHiddenWidgets={setHiddenWidgets}
    widgetOrder={widgetOrder}
    setWidgetOrder={setWidgetOrder}
    favorites={favorites}
    onToggleFavorite={toggleFavorite}
    onTaskUpdate={updateTask}
  />
)}

          {view === "capture" && (
            <Capture
              draft={draft}
              setDraft={setDraft}
              transcript={transcript}
              recordingStatus={recordingStatus}
              onRecordingComplete={handleRecordingComplete}
              onRetry={audioBlob && recordingStatus.includes("failed") ? () => handleRecordingComplete(audioBlob) : null}
              onUseTranscript={(text, append) => setDraft((current) => append && current.trim() ? current + "\n" + text : text)}
              onSample={() => {
                setDraft(SAMPLE_NOTE);
              }}
              onProcess={() => {
                beginReview(draft);
              }}
            />
          )}

         {view === "ledger" && (
          <>
  <Ledger
    notes={state.notes}
    transactions={state.transactions || []}
    onAddTransaction={(transaction) => {
      setState((current) => ({
        ...current,
        transactions: [
          transaction,
          ...(current.transactions || []),
        ],
      }));
      setNotice("Transaction added.");
    }}
    onDeleteNote={deleteNote}
  />
          <LedgerTools key={focusTarget?.view === "ledger" ? focusTarget.target : "ledger"} notes={state.notes} transactions={state.transactions || []}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onEdit={(note) => setReview({ note, existing: true })}
            onDeleteNote={(id) => deleteNote(id)}
            onTransaction={(item) => { setState((current) => ({ ...current, transactions: current.transactions.map((x) => x.id === item.id ? item : x) })); setNotice("Transaction updated."); }}
            onDeleteTransaction={(id) => {
              setState((current) => ({ ...current, transactions: current.transactions.filter((x) => x.id !== id) })); setNotice("Transaction deleted.");
            }}
            onPaid={(id, index, paid) => setState((current) => ({ ...current, notes: current.notes.map((note) => note.id !== id ? note : {
              ...note, receivables: note.receivables.map((item, i) => i === index ? { ...item, paid } : item),
            }) }))}
          />
          </>
)}
          {view === "tasks" && <TasksPage key={focusTarget?.view === "tasks" ? focusTarget.target : "tasks"} notes={state.notes} onUpdate={updateTask} onSchedule={scheduleTask} onCapture={() => setView("capture")} />}
          {view === "dispatch" && (
            <Dispatch
              actions={actions}
              sent={state.sent}
              report={state.report}
              onRun={runAction}
              onCapture={() => setView("capture")}
              onSchedule={(action) => scheduleTask({ title: action.note.tasks[0]?.title || action.title, date: action.note.tasks[0]?.date })}
            />
          )}

          {view === "memory" && (
            <Memory
              query={query}
              setQuery={setQuery}
              onAsk={handleMemoryAsk}
              loading={memoryLoading}
              answer={memory.answer}
              matches={memory.matches}
              asked={asked}
              onOpen={(note) => setReview({ note, existing: true })}
              onCapture={() => setView("capture")}
            />
          )}

          {view === "insights" && <Insights insights={insights} onCapture={() => setView("capture")} />}
          {view === "settings" && <BackupTools state={state} events={events} onRestore={(data) => {
            if (!isStoredState(data?.state) || !Array.isArray(data.events) || !data.events.every((event) =>
              event && ["string", "number"].includes(typeof event.id) && typeof event.title === "string" &&
              typeof event.date === "string" && typeof event.time === "string")) return false;
            if (!window.confirm("Replace this workspace with the backup?")) return null;
            setState({ ...data.state, transactions: data.state.transactions || [] });
            setEvents(data.events); setNotice("Workspace restored."); return true;
          }} />}

          {view === "calendar" && (
  <Calendar
    events={events}
    setEvents={setEvents}
    suggestedEvent={pendingCalendarEvent}
    onSuggestionHandled={() => setPendingCalendarEvent(null)}
  />
)}
          </div>
        </div>
        </ElasticPull>
      </main>
      {review && <Dialog title={review.existing ? "Edit note" : "Review note"} onClose={() => setReview(null)}>
        <NoteReview key={review.note.id} note={review.note} onSave={saveReview} onCancel={() => setReview(null)} />
      </Dialog>}
      {dialog === "search" && <Dialog title="Search workspace" onClose={() => setDialog("")}>
        <label>Search notes, tasks, people, transactions and events
          <input autoFocus value={globalQuery} onChange={(e) => setGlobalQuery(e.target.value)} /></label>
        {globalQuery.trim() && (searchWorkspace(state.notes, state.transactions || [], events, globalQuery).length
          ? searchWorkspace(state.notes, state.transactions || [], events, globalQuery).map((result) =>
            <WorkspaceButton variant="text" className="workspace-result" key={result.type + result.id} onClick={() => openResult(result)}>
              <strong>{result.type}</strong> · {result.title}<ChevronRight size={15} /></WorkspaceButton>)
          : <p>No results found.</p>)}
      </Dialog>}
      {dialog === "notifications" && <Dialog title="Notifications" onClose={() => setDialog("")}>
        <h3>Upcoming events</h3>
        {!events.some((event) => new Date(event.date + "T" + event.time) > new Date()) && <p>No upcoming events.</p>}
        {events.filter((event) => new Date(event.date + "T" + event.time) > new Date()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          .slice(0, 8).map((event) => <WorkspaceButton variant="text" className="workspace-result" key={event.id} onClick={() => openResult({ view: "calendar", target: "event-" + event.id })}>{event.title} · {event.date} {event.time}<ChevronRight size={15} /></WorkspaceButton>)}
        <h3>Overdue tasks</h3>
        {!workspaceTasks(state.notes).some((task) => isOverdue(task)) && <p>No overdue tasks.</p>}
        {workspaceTasks(state.notes).filter((task) => isOverdue(task)).map((task) => <WorkspaceButton variant="text" className="workspace-result" key={task.noteId + ":" + task.index}
          onClick={() => openResult({ view: "tasks", target: "task-" + task.noteId + "-" + task.index })}>{task.title} · {task.date}<ChevronRight size={15} /></WorkspaceButton>)}
        <h3>Pending actions</h3>
        {!actions.some((action) => !state.sent[action.id]) && <p>No pending actions.</p>}
        {actions.filter((action) => !state.sent[action.id]).slice(0, 5).map((action) => <WorkspaceButton variant="text" className="workspace-result" key={action.id}
          onClick={() => { setView("dispatch"); setDialog(""); }}>{action.title}<ChevronRight size={15} /></WorkspaceButton>)}
        <WorkspaceButton onClick={() => { setView("dispatch"); setDialog(""); }}>Review pending actions</WorkspaceButton>
        <p>Reminders run while this workspace is open.</p>
      </Dialog>}
      {notice && <div className="workspace-toast" role="status">{notice}
        {lastDeleted && <WorkspaceButton variant="text" onClick={() => {
          setState((current) => ({ ...current, notes: [lastDeleted, ...current.notes] })); setLastDeleted(null); setNotice("Deletion undone.");
        }}>Undo</WorkspaceButton>}
        <WorkspaceButton variant="icon" icon="close" aria-label="Dismiss message" onClick={() => { setNotice(""); setLastDeleted(null); }} />
      </div>}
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
// Capture page with voice input.
function Dashboard({ notes, insights, onNavigate, onOpenSection, onOpenEvent, events, transactions, range, setRange, hiddenWidgets, setHiddenWidgets, widgetOrder = ["Expenses", "Tasks", "Receivables", "Notes"], setWidgetOrder, favorites = [], onToggleFavorite, onTaskUpdate }) {
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  if (range === "Week") periodStart.setDate(periodStart.getDate() - (periodStart.getDay() + 6) % 7);
  if (range === "Month") periodStart.setDate(1);
  const periodNotes = notes.filter((note) => new Date(note.createdAt) >= periodStart && new Date(note.createdAt) <= new Date());
  const periodInsights = buildInsights(periodNotes);
  const manualSpent = transactions.filter((item) => item.type === "expense" && item.date >= dateKey(periodStart) && item.date <= dateKey())
    .reduce((sum, item) => sum + item.amount, 0);
  const visible = (name) => !hiddenWidgets.includes(name);
  const priorityTasks = workspaceTasks(notes).filter((task) => task.status !== "completed" &&
    (isOverdue(task) || task.date === dateKey())).sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a))).slice(0, 5);
  const todayEvents = events.filter((event) => event.date === dateKey()).sort((a, b) => a.time.localeCompare(b.time)).slice(0, 3);
  const recentNotes = notes.slice(0, 4);
  const allTasks = notes.flatMap((note) => note.tasks || []);

const completedTasks = allTasks.filter(
  (task) => task.status?.toLowerCase() === "completed"
).length;

const taskProgress = allTasks.length
  ? Math.round((completedTasks / allTasks.length) * 100)
  : 0;

  const totalReceivables = notes
    .flatMap((note) => note.receivables || [])
    .filter((item) => !item.paid)
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <section className="content-stack dashboard-content">
      <section className="panel dashboard-priorities">
        <div className="panel-heading">
          <div><span className="section-kicker">YOUR DAY</span><h2>Today’s priorities</h2>
            <p>Overdue tasks, today’s deadlines and scheduled events.</p></div>
          <WorkspaceButton variant="text" icon="calendar" onClick={() => onNavigate("calendar")}>Calendar</WorkspaceButton>
        </div>
        {priorityTasks.length || todayEvents.length ? <div className="priority-list">
          {priorityTasks.map((task) => <div className="priority-row" key={task.noteId + ":" + task.index}>
            <label><input type="checkbox" onChange={() => onTaskUpdate(task.noteId, task.index, { status: "completed" })} /> <span>{task.title}</span></label>
            <StatusBadge status={isOverdue(task) ? "Overdue" : "Pending"} />
          </div>)}
          {todayEvents.map((event) => <button className="priority-row priority-event" key={event.id}
            onClick={() => onOpenEvent(event.id)}><span>{event.title}</span><span>{event.time}</span></button>)}
        </div> : <EmptyState title="Your day is clear" detail="Tasks due today and scheduled events will appear here."
          actionLabel="Capture a note" onAction={() => onNavigate("capture")} />}
      </section>
      <div className="workspace-row dashboard-controls">
        <div className="workspace-row">
          <span className="field-label" style={{ margin: 0 }}>OVERVIEW PERIOD</span>
          <GlidingTabs
            ariaLabel="Overview period"
            activeId={range}
            onChange={setRange}
            items={["Day", "Week", "Month"].map((x) => ({ id: x, label: x }))}
          />
        </div>
        <ButtonMenu
          triggerLabel="Customize cards"
          triggerIcon={Settings}
          variant="secondary"
          align="right"
          customContent={() => (
            <>
              {["Expenses", "Tasks", "Receivables", "Notes"].map((name) => (
                <SquashToggle
                  key={name}
                  checked={visible(name)}
                  label={name}
                  onChange={() => setHiddenWidgets((current) =>
                    current.includes(name) ? current.filter((x) => x !== name) : [...current, name])}
                />
              ))}
            </>
          )}
        />
      </div>

      <DragTiltGrid
        items={widgetOrder
          .filter((id) => visible(id))
          .map((id) => ({ id, label: id }))}
        onReorder={(visibleOrder) => {
          const hidden = widgetOrder.filter((id) => !visible(id));
          setWidgetOrder?.([...visibleOrder, ...hidden]);
        }}
        renderItem={(item, { dragHandle }) => {
          if (item.id === "Expenses") {
            return (
              <article className="panel dashboard-card stat-expenses">
                <div className="stat-card-top">
                  <span>Total expenses</span>
                  <div className="workspace-row" style={{ gap: "4px" }}>
                    {dragHandle}
                    <div className="stat-icon">
                      <Wallet size={20} />
                    </div>
                  </div>
                </div>
                <strong className="stat-value">₹{periodInsights.totalSpent + manualSpent}</strong>
                <WorkspaceButton variant="text" icon="money" onClick={() => onOpenSection("ledger-expenses")}>View transactions</WorkspaceButton>
                <div className="stat-card-accent" />
              </article>
            );
          }
          if (item.id === "Tasks") {
            return (
              <article className="panel dashboard-card stat-tasks">
                <div className="stat-card-top">
                  <span>Pending tasks</span>
                  <div className="workspace-row" style={{ gap: "4px" }}>
                    {dragHandle}
                    <div className="stat-icon">
                      <Clock3 size={20} />
                    </div>
                  </div>
                </div>
                <strong className="stat-value">{insights.openTasks.length}</strong>
                <span className="stat-detail">Tasks awaiting follow-up</span>
                <WorkspaceButton variant="text" icon="task" onClick={() => onNavigate("tasks")}>Manage tasks</WorkspaceButton>

                <div className="stat-progress">
                  <div className="stat-progress-heading">
                    <span>Task completion</span>
                    <strong>{taskProgress}%</strong>
                  </div>
                  <div className="stat-progress-track">
                    <div
                      className="stat-progress-fill"
                      style={{ width: `${taskProgress}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          }
          if (item.id === "Receivables") {
            return (
              <article className="panel dashboard-card stat-receivables">
                <div className="stat-card-top">
                  <span>Money to collect</span>
                  <div className="workspace-row" style={{ gap: "4px" }}>
                    {dragHandle}
                    <div className="stat-icon">
                      <ArrowDownRight size={20} />
                    </div>
                  </div>
                </div>
                <strong className="stat-value">₹{totalReceivables}</strong>
                <span className="stat-detail">Recorded receivables</span>
                <WorkspaceButton variant="text" icon="money" onClick={() => onOpenSection("ledger-receivables")}>Manage receivables</WorkspaceButton>
                <div className="stat-card-accent" />
              </article>
            );
          }
          return (
            <article className="panel dashboard-card stat-notes">
              <div className="stat-card-top">
                <span>Notes this {range.toLowerCase()}</span>
                <div className="workspace-row" style={{ gap: "4px" }}>
                  {dragHandle}
                  <div className="stat-icon">
                    <FileText size={20} />
                  </div>
                </div>
              </div>
              <strong className="stat-value">{periodNotes.length}</strong>
              <span className="stat-detail">Recently captured information</span>
              <WorkspaceButton variant="text" icon="note" onClick={() => onOpenSection("ledger-notes")}>Open notes</WorkspaceButton>
              <div className="stat-card-accent" />
            </article>
          );
        }}
      />
      <div className="two-column-layout dashboard-overview-grid">
  {/* RECENT ACTIVITY */}
  <article className="panel dashboard-overview-card">
    <div className="panel-heading">
      <div>
        <span className="section-kicker">RECENT ACTIVITY</span>
        <h2>Your latest notes</h2>
        <p className="overview-subtitle">Your recently captured information.</p>
      </div>
      <button className="text-button" onClick={() => onNavigate("ledger")}>
        View all <ChevronRight size={15} />
      </button>
    </div>

    {recentNotes.length === 0 ? (
      <EmptyState
        title="No notes yet"
        detail="Your latest captured notes will appear here."
        actionLabel="Capture a note" onAction={() => onNavigate("capture")}
      />
    ) : (
      <div className="dashboard-activity">
        {recentNotes.map((note) => (
          <div className="memory-result dashboard-activity-item" key={note.id}>
            <div className="memory-result-icon">
              <FileText size={18} />
            </div>
            <div className="dashboard-activity-details">
              <strong>{formatDay(note.createdAt)}</strong>
              <p>{note.summary}</p>
            </div>
            <LiquidHeart
              active={favorites.includes(note.id)}
              onToggle={() => onToggleFavorite?.(note.id)}
              label={note.summary}
            />
          </div>
        ))}
      </div>
    )}
  </article>

  {/* SPENDING OVERVIEW */}
  <article className="panel dashboard-overview-card">
    <div className="panel-heading">
      <div>
        <span className="section-kicker">SPENDING OVERVIEW</span>
        <h2>Top categories</h2>
        <p className="overview-subtitle">Where your money is going.</p>
      </div>
      <div className="overview-heading-icon">
        <Wallet size={20} />
      </div>
    </div>

    {insights.categories.length === 0 ? (
      <EmptyState
        title="No expenses recorded"
        detail="Your spending breakdown will appear here after you capture expenses."
        actionLabel="Add expense in Ledger" onAction={() => onNavigate("ledger")}
      />
    ) : (
      <div className="category-list">
        {insights.categories.slice(0, 4).map((category) => (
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

    <button
      className="text-button dashboard-link"
      onClick={() => onNavigate("ledger")}
    >
      Open Ledger <ChevronRight size={15} />
    </button>
  </article>
</div>

      <article className="panel task-tracker-panel">
  <div className="panel-heading">
    <div>
      <span className="section-kicker">YOUR NEXT STEPS</span>
      <h2>Task tracker</h2>
      <p>Stay on top of your priorities.</p>
    </div>
    <button
      className="text-button"
      onClick={() => onNavigate("insights")}
    >
      View insights <ChevronRight size={15} />
    </button>
  </div>

  <div className="task-tracker-progress">
    <div className="task-tracker-progress-heading">
      <div>
        <strong>Overall progress</strong>
        <span>{completedTasks} of {allTasks.length} tasks completed</span>
      </div>
      <strong className="task-progress-percentage">
        {taskProgress}%
      </strong>
    </div>

    <div className="task-tracker-progress-track">
      <div
        className="task-tracker-progress-fill"
        style={{ width: `${taskProgress}%` }}
      />
    </div>
  </div>

  {insights.openTasks.length === 0 ? (
    <EmptyState title="You're all caught up!" detail="No pending tasks at the moment."
      actionLabel="Open tasks" actionIcon="task" onAction={() => onNavigate("tasks")} />
  ) : (
    <div className="task-tracker-list">
      {workspaceTasks(notes).filter((task) => task.status === "open").slice(0, 5).map((task, index) => (
        <div
          className="task-tracker-item"
          key={`${task.title}-${index}`}
        >
          <div className="task-tracker-icon">
            <CheckCircle2 size={19} />
          </div>

          <div className="task-tracker-details">
            <strong>{task.title}</strong>
            <span>Due {task.due}</span>
          </div>

          <StatusBadge status={isOverdue(task) ? "Overdue" : "Pending"} />
        </div>
      ))}
    </div>
  )}
</article>
    </section>
  );
}
function Capture({
  draft,
  setDraft,
  recordingStatus,
  transcript,
  onRecordingComplete,
  onUseTranscript,
  onRetry,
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
            <p>
              Turn your thoughts into organised information.
              Speak naturally or type your note below.
            </p>
          </div>

          <div className="panel-heading-icon">
            <Mic size={21} />
          </div>
        </div>

        <div className="capture-input-section">
          <label className="field-label" htmlFor="note-draft">
            WRITE YOUR NOTE
          </label>

          <textarea
            id="note-draft"
            className="note-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="For example: Met Rahul today. Need to pay ₹2,000 for the hardware by Friday..."
          />
        </div>

        <div className="capture-divider">
          <span>OR USE YOUR VOICE</span>
        </div>

        <VoiceRecorder
          onRecordingComplete={onRecordingComplete}
        />

        <TranscriptPreview transcript={transcript} onUse={onUseTranscript} status={recordingStatus} onRetry={onRetry} />

        <p className="feedback-message" aria-live="polite">
          {recordingStatus}
        </p>

        <div className="capture-footer">
          <button
            type="button"
            className="text-button"
            onClick={onSample}
          >
            Use sample
          </button>

          <ProgressButton
            variant="primary"
            icon={Sparkles}
            label="Process note"
            progressLabel="Extracting..."
            doneLabel="Extracted"
            duration={420}
            disabled={!draft.trim()}
            onClick={onProcess}
          />
        </div>
      </article>

      <div className="capture-side">
        <article className="panel extraction-panel">
          <div className="section-kicker">
            INTELLIGENT ORGANISATION
          </div>

          <h3>One note. Multiple insights.</h3>

          <p className="panel-description">
            VoxNexus automatically organises your information
            into useful categories.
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
              English or Hinglish works. Speak or write
              just as you normally would.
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
function Ledger({
  notes,
  transactions = [],
  onAddTransaction,
  onDeleteNote,
}) {
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [formError, setFormError] = useState("");

  const latest = notes[0];

  const noteExpenses = notes.flatMap((note) => note.expenses || []);

  const totalIncome = transactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  const totalExpenses =
    noteExpenses.reduce((sum, item) => sum + item.amount, 0) +
    transactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);

  const totalReceivables = notes
    .flatMap((note) => note.receivables || [])
    .filter((item) => !item.paid)
    .reduce((sum, item) => sum + item.amount, 0);

  function handleAddTransaction(event) {
    event.preventDefault();
    setFormError("");

    const numericAmount = Number(amount);

    if (!numericAmount || numericAmount <= 0 || !Number.isFinite(numericAmount)) {
      setFormError("Please enter an amount greater than zero.");
      return;
    }
    if (!description.trim()) {
      setFormError("Please enter a short description for this transaction.");
      return;
    }
    if (!date) {
      setFormError("Please choose a transaction date.");
      return;
    }

    const transaction = {
      id: String(Date.now()),
      type,
      amount: numericAmount,
      description: description.trim(),
      category,
      date,
    };

    onAddTransaction(transaction);

    setAmount("");
    setDescription("");
    setCategory("Food");
  }

  return (
    <section className="content-stack">

      <div className="dashboard-grid">
        <article className="panel dashboard-card">
          <div className="stat-card-top">
            <span>Total income</span>
            <ArrowDownRight size={19} />
          </div>
          <strong className="stat-value">₹{totalIncome}</strong>
          <span className="stat-detail">Manually recorded income</span>
        </article>

        <article className="panel dashboard-card">
          <div className="stat-card-top">
            <span>Total expenses</span>
            <ArrowUpRight size={19} />
          </div>
          <strong className="stat-value">₹{totalExpenses}</strong>
          <span className="stat-detail">Notes and recorded transactions</span>
        </article>

        <article className="panel dashboard-card">
          <div className="stat-card-top">
            <span>Money to collect</span>
            <Wallet size={19} />
          </div>
          <strong className="stat-value">₹{totalReceivables}</strong>
          <span className="stat-detail">Outstanding receivables</span>
        </article>
      </div>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">FINANCIAL MANAGEMENT</span>
            <h2>Add a transaction</h2>
            <p>Record money received or money spent.</p>
          </div>
          <Wallet size={22} />
        </div>

       <form
  onSubmit={handleAddTransaction}
  className="content-stack transaction-form"
  noValidate
>
          {formError && <p className="inline-error-banner" role="alert">{formError}</p>}

          <div className="field-group">
            <label className="field-label">TRANSACTION TYPE</label>
            <GlidingTabs
              ariaLabel="Transaction type"
              activeId={type}
              onChange={setType}
              items={[
                { id: "income", label: "Income" },
                { id: "expense", label: "Expense" },
              ]}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="finance-amount">
              AMOUNT (₹)
            </label>
            <input
              id="finance-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter amount"
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="finance-description">
              DESCRIPTION
            </label>
            <input
              id="finance-description"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="e.g. Freelance payment or groceries"
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="finance-category">
              CATEGORY
            </label>
            <select
              id="finance-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option>Food</option>
              <option>Travel</option>
              <option>Education</option>
              <option>Shopping</option>
              <option>Salary</option>
              <option>Freelance</option>
              <option>Business</option>
              <option>Other</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="finance-date">
              DATE
            </label>
            <input
              id="finance-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>

          <ProgressButton
            type="submit"
            variant="primary"
            icon={Plus}
            label="Add transaction"
            progressLabel="Saving..."
            doneLabel="Added"
            duration={360}
          />

        </form>
      </article>

      {latest && (
        <article className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">
                LATEST ENTRY · {formatClock(latest.createdAt)}
              </span>
              <h2>{latest.summary}</h2>
            </div>

            <StatusBadge status="Completed">Processed</StatusBadge>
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
        </article>
      )}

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
function Dispatch({ actions, sent, report, onRun, onSchedule, onCapture }) {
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
            actionLabel="Capture a note" onAction={onCapture}
          />
        ) : (
          <div className="action-list">
            {actions.map((action) => <ActionDraft key={action.id} action={action} prepared={Boolean(sent[action.id])}
              onPrepare={onRun} onSchedule={onSchedule} />)}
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
            actionLabel="Capture a note" onAction={onCapture}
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
function Highlight({ text, query }) {
  const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length > 2);
  return text.split(/(\s+)/).map((part, index) => terms.some((term) => part.toLowerCase().includes(term))
    ? <mark key={index}>{part}</mark> : part);
}

function Memory({ query, setQuery, onAsk, loading = false, answer, matches, asked, onOpen, onCapture }) {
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

        <SkeletonHandoff loading={loading} variant="lines">
          {asked && (
            <div className="memory-answer">
              <div className="answer-label">
                <Sparkles size={15} /> MEMORY RESULT
              </div>

              <p>{answer}</p>
            </div>
          )}
        </SkeletonHandoff>
      </article>

      <div className="section-heading">
        <div>
          <span className="section-kicker">MATCHING RECORDS</span>
          <h2>Relevant notes</h2>
        </div>

        <span className="record-count">{matches.length} matches</span>
      </div>

      <SkeletonHandoff loading={loading} variant="results">
        {matches.length === 0 ? (
          <EmptyState
            title="No matching notes"
            detail="Try another question or capture more notes."
            actionLabel="Capture a note" onAction={onCapture}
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
                  <p className="hanging-quote"><span className="quote-mark-open">“</span><Highlight text={note.raw} query={asked} /><span className="quote-mark-close">”</span></p>
                  <WorkspaceButton variant="text" icon="note" onClick={() => onOpen(note)}>Open source note</WorkspaceButton>
                </div>

                <ChevronRight size={17} />
              </article>
            ))}
          </div>
        )}
      </SkeletonHandoff>
    </section>
  );
}

// Insights dashboard.
function Insights({ insights, onCapture }) {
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
              actionLabel="Capture a note" onAction={onCapture}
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
            actionLabel="Capture a note" onAction={onCapture}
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

