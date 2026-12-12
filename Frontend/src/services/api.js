const API_BASE_URL = "http://localhost:5000";
export async function getCalendarEvents() {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events`
  );

  if (!response.ok) {
    throw new Error("Unable to load calendar events");
  }

  return response.json();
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

  if (!response.ok) {
    throw new Error("Unable to create event");
  }

  return response.json();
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

  if (!response.ok) {
    throw new Error("Unable to transcribe audio");
  }

  return response.json();
}