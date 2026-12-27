import WorkspaceButton from "./WorkspaceButton";
import EmptyState from "./EmptyState";
import StatusBadge from "./StatusBadge";
import { GlidingTabs, HoldToDeleteButton, LiquidHeart, ProgressButton, SquashToggle } from "./Interactions";
import { useEffect, useRef, useState } from "react";
import { Check, Download, Save } from "lucide-react";
import { dateKey, isOverdue, workspaceTasks, downloadFile, transactionsCsv } from "../lib/workspace";
import { parseNote } from "../lib/engine";

export function Dialog({ title, onClose, children }) {
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    (panel.current?.querySelector("input, textarea") || panel.current)?.focus();
    function handleKey(event) {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab") return;
      const items = panel.current?.querySelectorAll("button:not(:disabled), input:not(:disabled), select, textarea, a[href]");
      if (!items?.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("keydown", handleKey); previous?.focus?.(); };
  }, []);
  return <div className="workspace-overlay" onMouseDown={onClose}>
    <section className="workspace-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      ref={panel} onMouseDown={(event) => event.stopPropagation()}>
      <header className="workspace-row"><h2>{title}</h2><WorkspaceButton variant="icon" icon="close" onClick={onClose} aria-label="Close dialog" /></header>
      {children}
    </section>
  </div>;
}

export function NoteReview({ note, onSave, onCancel }) {
  const [edited, setEdited] = useState(() => structuredClone(note));
  function changeItem(group, index, key, value) {
    setEdited((current) => ({ ...current, [group]: current[group].map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  }
  const fields = {
    tasks: [["title", "Task"], ["due", "Due description"], ["date", "Due date", "date"]],
    people: [["name", "Name"], ["detail", "Details"]],
    expenses: [["amount", "Amount", "number"], ["description", "Description"], ["category", "Category"]],
    receivables: [["person", "Person"], ["amount", "Amount", "number"], ["reason", "Reason"]],
  };
  return <div className="panel workspace-section">
    <h2>Review extracted information</h2>
    <p>Check these details before saving your note.</p>
    <label>Original note<textarea value={edited.raw} onChange={(e) => setEdited({ ...edited, raw: e.target.value, summary: e.target.value.slice(0, 160) })} /></label>
    <WorkspaceButton icon="retry" variant="text" type="button" disabled={!edited.raw.trim()} onClick={() => {
      const parsed = parseNote(edited.raw, edited.createdAt, edited.weekKind);
      setEdited({ ...parsed, id: edited.id });
    }}>Extract again from note</WorkspaceButton>
    {Object.entries(fields).map(([group, definitions]) => <fieldset key={group}>
      <legend>{group[0].toUpperCase() + group.slice(1)}</legend>
      {edited[group].length === 0 && <p>No {group} detected.</p>}
      {edited[group].map((item, index) => <div className="workspace-fields" key={index}>
        {definitions.map(([key, label, type]) => <label key={key}>{label}
          <input type={type || "text"} min={type === "number" ? "0.01" : undefined} step={type === "number" ? "any" : undefined}
            value={item[key] ?? ""} onChange={(e) => changeItem(group, index, key, type === "number" ? Number(e.target.value) : e.target.value)} />
        </label>)}
        <WorkspaceButton variant="text" icon="delete" className="workspace-danger" type="button" onClick={() => setEdited({ ...edited, [group]: edited[group].filter((_, i) => i !== index) })}>Remove</WorkspaceButton>
      </div>)}
      <WorkspaceButton variant="text" icon="add" type="button" onClick={() => {
        const defaults = { tasks: { title: "", due: "This week", status: "open" }, people: { name: "", detail: "" },
          expenses: { amount: 1, description: "", category: "General" }, receivables: { person: "", amount: 1, reason: "" } };
        setEdited({ ...edited, [group]: [...edited[group], defaults[group]] });
      }}>Add {group === "people" ? "person" : group.slice(0, -1)}</WorkspaceButton>
    </fieldset>)}
    {(() => {
      const missingRaw = !edited.raw.trim();
      const missingTask = edited.tasks.some((x) => !x.title.trim());
      const missingPerson = edited.people.some((x) => !x.name.trim());
      const badExpense = edited.expenses.some((x) => !x.description.trim() || !(x.amount > 0));
      const badReceivable = edited.receivables.some((x) => !x.person.trim() || !(x.amount > 0));
      const validationMsg = missingRaw
        ? "Note text cannot be empty before saving."
        : missingTask
        ? "Every task needs a title before saving."
        : missingPerson
        ? "Every person entry needs a name before saving."
        : badExpense
        ? "Every expense needs a description and an amount greater than zero."
        : badReceivable
        ? "Every receivable needs a person name and an amount greater than zero."
        : "";
      return <>
        {validationMsg && <p className="inline-error-banner" role="alert">{validationMsg}</p>}
        <div className="workspace-row">
          <WorkspaceButton variant="secondary" onClick={onCancel}>Cancel</WorkspaceButton>
          <WorkspaceButton variant="primary" icon="save" disabled={Boolean(validationMsg)} onClick={() => onSave(edited)}>Save note</WorkspaceButton>
        </div>
      </>;
    })()}
  </div>;
}

export function TasksPage({ notes, onUpdate, onSchedule, onCapture }) {
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState(null);
  const tasks = workspaceTasks(notes);
  const visible = tasks.filter((task) => filter === "All" || (filter === "Overdue" ? isOverdue(task) :
    filter === "Completed" ? task.status === "completed" : task.status !== "completed"));
  return <section className="panel workspace-section">
    <h2>Task list</h2>
    <div className="workspace-row">
      <GlidingTabs
        ariaLabel="Filter tasks"
        activeId={filter}
        onChange={setFilter}
        items={["All", "Pending", "Completed", "Overdue"].map((x) => ({ id: x, label: x }))}
      />
    </div>
    {!visible.length && <EmptyState title="No tasks in this view" detail="Capture a note with a task or change the filter."
      actionLabel="Capture a note" onAction={onCapture} />}
    {visible.map((task) => <article id={"task-" + task.noteId + "-" + task.index} className="workspace-item" key={task.noteId + ":" + task.index}>
      <div className="workspace-row">
        <label><input type="checkbox" checked={task.status === "completed"} onChange={(e) =>
          onUpdate(task.noteId, task.index, { status: e.target.checked ? "completed" : "open" })} /> {task.title}</label>
        <StatusBadge status={isOverdue(task) ? "Overdue" : task.status === "completed" ? "Completed" : "Pending"} />
      </div>
      <p>Due {task.date || task.due} · {task.priority || "Normal"} priority</p>
      {editing?.noteId === task.noteId && editing.index === task.index ? <div className="workspace-fields">
        <label>Title<input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
        <label>Due date<input type="date" value={editing.date || ""} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></label>
        <label>Priority<select value={editing.priority || "Normal"} onChange={(e) => setEditing({ ...editing, priority: e.target.value })}>
          {["Low", "Normal", "High"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <ProgressButton
          variant="primary"
          icon={Save}
          label="Save"
          progressLabel="Saving..."
          doneLabel="Saved"
          duration={350}
          disabled={!editing.title.trim()}
          onClick={() => {
            onUpdate(task.noteId, task.index, { title: editing.title.trim(), date: editing.date, priority: editing.priority,
              due: editing.date || task.due }); setEditing(null);
          }}
        />
        <WorkspaceButton onClick={() => setEditing(null)}>Cancel</WorkspaceButton>
      </div> : <div className="workspace-row"><WorkspaceButton icon="edit" onClick={() => setEditing(task)}>Edit task</WorkspaceButton>
        <WorkspaceButton icon="calendar" onClick={() => onSchedule(task)}>Schedule</WorkspaceButton></div>}
    </article>)}
  </section>;
}

export function ActionDraft({ action, prepared, onPrepare, onSchedule }) {
  const [payload, setPayload] = useState(action.payload);
  const [feedback, setFeedback] = useState("");
  return <article className="action-card">
    <span className="action-kind">{action.kind}</span><h3>{action.title}</h3><p>{action.detail}</p>
    <label>Draft<textarea value={payload} onChange={(e) => setPayload(e.target.value)} /></label>
    <div className="workspace-row">
      <ProgressButton
        variant="primary"
        icon={Check}
        label={prepared ? "Prepared" : "Prepare"}
        progressLabel="Preparing..."
        doneLabel="Prepared"
        duration={450}
        disabled={prepared}
        onClick={() => onPrepare({ ...action, payload })}
      />
      <WorkspaceButton icon="copy" onClick={async () => {
        try { await navigator.clipboard.writeText(payload); setFeedback("Copied."); }
        catch { setFeedback("Copy unavailable. Select the draft text to copy it."); }
      }}>Copy draft</WorkspaceButton>
      {action.kind === "Calendar" && <WorkspaceButton icon="calendar" onClick={() => onSchedule(action)}>Schedule</WorkspaceButton>}
    </div>
    <p role="status">{feedback}</p>
  </article>;
}

export function LedgerTools({ notes, transactions, favorites = [], onToggleFavorite, onEdit, onDeleteNote, onTransaction, onDeleteTransaction, onPaid }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [month, setMonth] = useState("");
  const [noteMonth, setNoteMonth] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [editing, setEditing] = useState(null);
  const filtered = notes.filter((note) => note.raw.toLowerCase().includes(query.toLowerCase()) &&
    (!noteMonth || dateKey(new Date(note.createdAt)).startsWith(noteMonth)) &&
    (!onlyFavorites || favorites.includes(note.id)))
    .sort((a, b) => sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt));
  const rows = transactions.filter((item) => !month || item.date.startsWith(month));
  return <section className="panel workspace-section">
    <div className="workspace-row" style={{ justifyContent: "space-between" }}>
      <h2 id="ledger-notes">Manage records</h2>
      <SquashToggle
        checked={onlyFavorites}
        onChange={setOnlyFavorites}
        label="Favorites only"
      />
    </div>
    <div className="workspace-fields">
      <label>Search notes<input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <label>Sort notes<select value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
      <label>Note month<input type="month" value={noteMonth} onChange={(e) => setNoteMonth(e.target.value)} /></label>
    </div>
    {filtered.length ? filtered.map((note) => <article id={"note-" + note.id} className="workspace-item workspace-row" key={note.id}>
      <div><strong>{note.summary}</strong><p>{new Date(note.createdAt).toLocaleDateString()}</p></div>
      <div className="workspace-row">
        <LiquidHeart
          active={favorites.includes(note.id)}
          onToggle={() => onToggleFavorite?.(note.id)}
          label={note.summary}
        />
        <WorkspaceButton icon="edit" onClick={() => onEdit(note)}>View / edit</WorkspaceButton>
        <HoldToDeleteButton
          label="Hold to delete"
          holdingLabel="Deleting..."
          onDelete={() => onDeleteNote(note.id)}
        />
      </div>
    </article>) : <p>No matching notes.</p>}
    <h2 id="ledger-expenses">Transactions</h2>
    <div className="workspace-row"><label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      <WorkspaceButton icon="download" onClick={() => downloadFile("transactions.csv", transactionsCsv(rows), "text/csv")}>Export CSV</WorkspaceButton></div>
    <p>Income ₹{rows.filter((x) => x.type === "income").reduce((s, x) => s + x.amount, 0)} · Expenses ₹{rows.filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0)}</p>
    {rows.map((item) => <article id={"transaction-" + item.id} className="workspace-item" key={item.id}>
      {editing?.id === item.id ? <div className="workspace-fields">
        {["description", "category", "amount", "date"].map((key) => <label key={key}>{key}
          <input type={key === "amount" ? "number" : key === "date" ? "date" : "text"} value={editing[key]}
            onChange={(e) => setEditing({ ...editing, [key]: key === "amount" ? Number(e.target.value) : e.target.value })} /></label>)}
        <WorkspaceButton variant="primary" icon="save" disabled={!editing.description.trim() || !editing.date || !(editing.amount > 0)} onClick={() => { onTransaction(editing); setEditing(null); }}>Save</WorkspaceButton>
        <WorkspaceButton onClick={() => setEditing(null)}>Cancel</WorkspaceButton>
      </div> : <div className="workspace-row"><span>{item.date} · {item.description} · {item.type} ₹{item.amount} · {item.category}</span>
        <WorkspaceButton icon="edit" onClick={() => setEditing(item)}>Edit</WorkspaceButton>
        <HoldToDeleteButton
          label="Hold to delete"
          holdingLabel="Deleting..."
          onDelete={() => onDeleteTransaction(item.id)}
        />
      </div>}
    </article>)}
    <h2 id="ledger-receivables">Receivables</h2>
    {notes.flatMap((note) => note.receivables.map((item, index) => <article className="workspace-item workspace-row" key={note.id + ":" + index}>
      <span>{item.person} · ₹{item.amount} · {item.reason}</span>
      <StatusBadge status={item.paid ? "Paid" : "Pending"} />
      <WorkspaceButton icon="check" onClick={() => onPaid(note.id, index, !item.paid)}>{item.paid ? "Reopen" : "Mark paid"}</WorkspaceButton>
    </article>))}
  </section>;
}

export function BackupTools({ state, events, onRestore }) {
  const [message, setMessage] = useState("");
  return <section className="panel workspace-section"><h2>Workspace backup</h2>
    <div>
      <ProgressButton
        variant="primary"
        icon={Download}
        label="Download backup"
        progressLabel="Packaging..."
        doneLabel="Downloaded"
        duration={450}
        onClick={() => downloadFile("voxnexus-backup.json", JSON.stringify({ state, events }, null, 2), "application/json")}
      />
    </div>
    <label>Restore backup<input type="file" accept=".json,application/json" onChange={async (event) => {
      const input = event.target;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const restored = onRestore(data);
        setMessage(restored === null ? "Restore cancelled." : restored ? "Backup restored." : "This backup format is not supported.");
      } catch { setMessage("Unable to read backup."); }
      input.value = "";
    }} /></label><p role="status">{message}</p>
  </section>;
}

export { dateKey };
