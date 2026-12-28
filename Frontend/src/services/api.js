const API_BASE_URL = "http://localhost:5000";

async function readResponse(response, fallbackMessage) {
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || fallbackMessage);
  }
  return result;
}

export async function getCalendarEvents() {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events`
  );

  return readResponse(response, "Unable to load calendar events");
}

export async function createCalendarEvent(event) {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    }
  );

  return readResponse(response, "Unable to create event");
}

export async function updateCalendarEvent(id, event) {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${id}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    }
  );

  return readResponse(response, "Unable to update event");
}

export async function deleteCalendarEvent(id) {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${id}`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || "Unable to delete event");
  }
}

export async function transcribeAudio(audioBlob) {
  const formData = new FormData();

  formData.append("audio", audioBlob, "recording.webm");

  const response = await fetch(
    `${API_BASE_URL}/api/transcribe`,
    {
      method: "POST",
      body: formData,
    }
  );

  return readResponse(response, "Unable to transcribe audio");
}