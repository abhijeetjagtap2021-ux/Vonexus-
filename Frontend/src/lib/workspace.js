export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function readEvents() {
  try {
    const events = JSON.parse(localStorage.getItem("voxnexus-events") || "[]");
    return Array.isArray(events) ? events : [];
  } catch {
    return [];
  }
}

export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function transactionsCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? "");
    const safe = /^[=+@\t\r-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  return [["Date", "Type", "Description", "Category", "Amount"], ...rows.map(
    (row) => [row.date, row.type, row.description, row.category, row.amount]
  )].map((row) => row.map(cell).join(",")).join("\r\n");
}

export function workspaceTasks(notes) {
  return notes.flatMap((note) => (note.tasks || []).map((task, index) => ({
    ...task, date: task.date || inferTaskDate(task.due, new Date(note.createdAt)), noteId: note.id, index,
  })));
}

export function actionsForNote(note) {
  const actions = note.tasks.map((task, index) => ({
    id: note.id + "-task-" + index, kind: "Calendar", title: "Schedule " + task.title,
    detail: "Choose a time for this task.", payload: task.title + "\nDue " + (task.date || task.due),
  }));
  note.receivables.forEach((item, index) => actions.push({
    id: note.id + "-payment-" + index, kind: "Payment message", title: "Draft a reminder for " + item.person,
    detail: "Review and copy this message to share it.", payload: "Hi " + item.person + ", a reminder for ₹" + item.amount + " for " + item.reason + ".",
  }));
  actions.push({ id: note.id + "-report", kind: "Progress report", title: "Append project update",
    detail: "Add this note to your local progress review.", payload: note.raw });
  return actions;
}

export function taskDueDate(task) {
  if (!task.date) return null;
  const date = new Date(task.date + "T23:59:59");
  return Number.isNaN(date.getTime()) ? null : date;
}

export function inferTaskDate(due, now = new Date()) {
  const text = (due || "").toLowerCase();
  const date = new Date(now);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/tomorrow/.test(text)) date.setDate(date.getDate() + 1);
  else if (/today/.test(text)) { /* use today */ }
  else {
    const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const day = weekdays.findIndex((name) => text.includes(name));
    if (day < 0) return "";
    date.setDate(date.getDate() + (day - date.getDay() + 7) % 7);
  }
  return dateKey(date);
}

export function isOverdue(task, now = new Date()) {
  const due = taskDueDate(task);
  return task.status !== "completed" && Boolean(due && due < now);
}

export function searchWorkspace(notes, transactions, events, query) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const entries = [
    ...notes.map((note) => ({ type: "Note", title: note.summary, text: note.raw, view: "ledger", id: note.id, target: "note-" + note.id })),
    ...workspaceTasks(notes).map((task) => ({ type: "Task", title: task.title, text: task.due, view: "tasks", id: task.noteId + task.index, target: "task-" + task.noteId + "-" + task.index })),
    ...notes.flatMap((note) => (note.people || []).map((person, index) => ({
      type: "Person", title: person.name, text: person.detail, view: "ledger", id: note.id + index, target: "note-" + note.id,
    }))),
    ...transactions.map((item) => ({ type: "Transaction", title: item.description, text: item.category + " " + item.amount, view: "ledger", id: item.id, target: "transaction-" + item.id })),
    ...events.map((item) => ({ type: "Event", title: item.title, text: item.date + " " + item.time, view: "calendar", id: item.id, target: "event-" + item.id, date: item.date })),
  ];
  return entries.filter((entry) => terms.every((term) => (entry.title + " " + entry.text).toLowerCase().includes(term))).slice(0, 30);
}
