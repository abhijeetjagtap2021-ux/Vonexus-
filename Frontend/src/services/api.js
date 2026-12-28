const API_BASE_URL = "http://localhost:5000";

async function readResponse(response, fallbackMessage) {
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || fallbackMessage);
  }
  return result;
}

export async function getCalendarEvents() {
  const response = await fetch(`${API_BASE_URL}/api/calendar/events`);
  return readResponse(response, "Unable to load calendar events");
}

export async function createCalendarEvent(event) {
  const response = await fetch(`${API_BASE_URL}/api/calendar/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });
  return readResponse(response, "Unable to create event");
}

export async function updateCalendarEvent(id, event) {
  const response = await fetch(`${API_BASE_URL}/api/calendar/events/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });
  return readResponse(response, "Unable to update event");
}

export async function deleteCalendarEvent(id) {
  const response = await fetch(`${API_BASE_URL}/api/calendar/events/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || "Unable to delete event");
  }
}

export async function transcribeAudio(audioBlob) {
  const formData = new FormData();
  formData.append("audio", audioBlob, "recording.webm");

  const response = await fetch(`${API_BASE_URL}/api/transcribe`, {
    method: "POST",
    body: formData,
  });

  return readResponse(response, "Unable to transcribe audio");
}

export async function understandText(text, save = false) {
  const response = await fetch(`${API_BASE_URL}/api/understand`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, save }),
  });

  return readResponse(response, "Unable to understand note");
}

export async function saveLogToDatabase(note) {
  const items = [
    ...(note.tasks || []).map((task) => ({
      type: "task",
      title: task.title,
      person: null,
      amount: null,
      date: task.date || null,
      time: null,
      category: null,
    })),
    ...(note.expenses || []).map((expense) => ({
      type: "expense",
      title: expense.description,
      person: null,
      amount: Number(expense.amount),
      date: null,
      time: null,
      category: expense.category || "General",
    })),
    ...(note.receivables || []).map((item) => ({
      type: item.kind === "payment_to_make" ? "payment_to_make" : "money_to_collect",
      title: item.reason || "Pending payment",
      person: item.person,
      amount: Number(item.amount),
      date: null,
      time: null,
      category: "Finance",
    })),
    ...(note.people || []).map((person) => ({
      type: "contact",
      title: person.detail || "Mentioned in a note",
      person: person.name,
      amount: null,
      date: null,
      time: null,
      category: null,
    })),
  ];

  const response = await fetch(`${API_BASE_URL}/api/logs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      raw: note.raw,
      intent: "LOG",
      items,
    }),
  });

  return readResponse(response, "Unable to save note to database");
}

export async function getAllDatabaseData() {
  const response = await fetch(`${API_BASE_URL}/api/data`);
  return readResponse(response, "Unable to load database records");
}