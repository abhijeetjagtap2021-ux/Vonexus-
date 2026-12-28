import { useState } from "react";
import WorkspaceButton from "../components/WorkspaceButton";
import { GlidingTabs, HoldToDeleteButton, SquashToggle } from "../components/Interactions";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
} from "../services/api";
import {
  CalendarDays,
  Plus,
  Clock,
  Trash2,
  Pencil,
  X,
  Bell,
  CalendarCheck,
  CalendarClock,
} from "lucide-react";

// Format dates as YYYY-MM-DD
function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const REMINDER_OPTIONS = [
  { value: 0, label: "No reminder" },
  { value: 5, label: "5 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
];
export default function Calendar({
  suggestedEvent,
  onSuggestionHandled,
  events,
  setEvents,
}) {

  // Event form states
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [reminder, setReminder] = useState("15");
  const [editingId, setEditingId] = useState(null);
  const [notificationStatus, setNotificationStatus] = useState("");
  const [formError, setFormError] = useState("");
  const [calendarView, setCalendarView] = useState("Month");
  const [repeat, setRepeat] = useState(false);

  // Monthly calendar states
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(
    () => formatDateKey(new Date())
  );

  // Event popup state
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [showEventDetails, setShowEventDetails] = useState(false);


  // Enable browser notifications
  async function enableNotifications() {
    if (!("Notification" in window)) {
      setNotificationStatus(
        "This browser does not support notifications."
      );
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      setNotificationStatus("Notifications enabled!");
    } else {
      setNotificationStatus(
        "Notification permission was not granted."
      );
    }
  }

  // Reset event form
  function resetForm() {
    setTitle("");
    setDate("");
    setTime("");
    setReminder("15");
    setEditingId(null);
    setRepeat(false);
  }

  // Add or update an event
  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    if (!title.trim() || !date || !time) {
      setFormError("Please enter an event name, date, and time before saving.");
      return;
    }

    if (new Date(`${date}T${time}`).getTime() <= Date.now()) {
      setFormError("Please choose a date and time in the future.");
      return;
    }

    const eventData = {
      title: title.trim(),
      date,
      time,
      reminder: Number(reminder),
      reminderSent: false,
    };

    try {
      if (editingId !== null) {
        const updatedEvent = await updateCalendarEvent(editingId, eventData);
        setEvents((current) =>
          current.map((event) => event.id === editingId ? updatedEvent : event)
        );
      } else {
        const count = repeat ? 8 : 1;
        const start = new Date(date + "T12:00:00");
        const additions = Array.from({ length: count }, async (_, index) => {
          const occurrence = new Date(start);
          occurrence.setDate(occurrence.getDate() + index * 7);
          return createCalendarEvent({
            ...eventData,
            date: formatDateKey(occurrence),
          });
        });
        const createdEvents = await Promise.all(additions);
        setEvents((current) => [...current, ...createdEvents]);
      }

      resetForm();
      setNotificationStatus("Event saved.");
    } catch (error) {
      setFormError(error.message);
    }
  }
  // Confirm and save an event suggested by Capture.
async function handleAcceptSuggestion() {
  if (!suggestedEvent) return;

  const eventDateTime = new Date(
    `${suggestedEvent.date}T${suggestedEvent.time}`
  );

  if (eventDateTime.getTime() <= Date.now()) {
    setFormError("The suggested event time has already passed. Edit the date or time below to schedule it.");
    onSuggestionHandled?.();
    return;
  }

  const newEvent = {
    title: suggestedEvent.title,
    date: suggestedEvent.date,
    time: suggestedEvent.time,
    reminder: suggestedEvent.reminder ?? 15,
    reminderSent: false,
  };

  try {
    const savedEvent = await createCalendarEvent(newEvent);
    setEvents((current) => [...current, savedEvent]);
  } catch (error) {
    setFormError(error.message);
    return;
  }
  setSelectedDate(suggestedEvent.date);

  setCurrentMonth(
    new Date(
      Number(suggestedEvent.date.slice(0, 4)),
      Number(suggestedEvent.date.slice(5, 7)) - 1,
      1
    )
  );

  resetForm();
  onSuggestionHandled?.();
}

  // Load an event into the form for editing
  function handleEdit(event) {
    setEditingId(event.id);
    setTitle(event.title);
    setDate(event.date);
    setTime(event.time);
    setReminder(String(event.reminder ?? 0));
  }

  // Delete an event (confirmed via HoldToDeleteButton)
  async function handleDelete(id) {
    try {
      await deleteCalendarEvent(id);
      setEvents((current) => current.filter((event) => event.id !== id));
    } catch (error) {
      setNotificationStatus(error.message);
      return;
    }

    if (editingId === id) {
      resetForm();
    }

    setShowEventDetails(false);
    setSelectedEventId(null);
    setNotificationStatus("Event deleted.");
  }

  // Sort events by date and time
  const sortedEvents = [...events].sort((a, b) =>
    `${a.date}T${a.time}`.localeCompare(
      `${b.date}T${b.time}`
    )
  );

  // Monthly calendar calculations
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarDays = Array.from(
    { length: 42 },
    (_, index) => {
      const day = index - firstDay + 1;

      if (day < 1 || day > daysInMonth) {
        return null;
      }

      return new Date(year, month, day);
    }
  );

  // Events for selected date
  const selectedDayEvents = sortedEvents.filter(
    (event) => event.date === selectedDate
  );

  // Currently selected event for popup
  const selectedEvent = events.find(
    (event) => event.id === selectedEventId
  );

  // Change displayed month
  function changeMonth(direction) {
    if (calendarView !== "Month") {
      const next = new Date(selectedDate + "T12:00:00");
      next.setDate(next.getDate() + direction * (calendarView === "Week" ? 7 : 1));
      setSelectedDate(formatDateKey(next));
      setCurrentMonth(new Date(next.getFullYear(), next.getMonth(), 1));
      return;
    }
    const next = new Date(year, month + direction, 1);
    setCurrentMonth(next);
    setSelectedDate(formatDateKey(next));
  }

  // Today's date
  const today = new Date();
  const todayString = formatDateKey(today);

  // Calendar statistics
  const todayEvents = events.filter(
    (event) => event.date === todayString
  );

  const upcomingEvents = events.filter(
    (event) =>
      new Date(`${event.date}T${event.time}`).getTime() >
      Date.now()
  );

  const activeReminders = upcomingEvents.filter(
    (event) => Number(event.reminder ?? 0) > 0
  );

  return (
    <section className="calendar-page">

      {/* Calendar Heading */}
      <div className="calendar-heading">
        <div>
          <span className="section-kicker">
            PLAN YOUR SCHEDULE
          </span>

          <h2>My Calendar</h2>

          <p>
            Manage your meetings, reminders and upcoming events.
          </p>
        </div>

        <CalendarDays size={35} />
      </div>
      {/* Suggested Event from Capture */}
{suggestedEvent && (
  <div className="panel calendar-suggestion-panel">
    <div>
      <span className="section-kicker">
        DETECTED FROM YOUR NOTE
      </span>

      <h3>Would you like to add this event?</h3>

      <p>
        <strong>{suggestedEvent.title}</strong>
      </p>

      <p>
        <CalendarDays size={15} />
        {" "}
        {new Date(
          `${suggestedEvent.date}T00:00:00`
        ).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>

      <p>
        <Clock size={15} />
        {" "}
        {suggestedEvent.time}
      </p>
    </div>

    <div className="calendar-suggestion-actions">
      <button
        type="button"
        className="button button-primary"
        onClick={handleAcceptSuggestion}
      >
        <CalendarCheck size={17} />
        Add to Calendar
      </button>

      <WorkspaceButton
        icon="edit"
        onClick={() => {
          setTitle(suggestedEvent.title); setDate(suggestedEvent.date); setTime(suggestedEvent.time);
          setReminder(String(suggestedEvent.reminder ?? 15)); onSuggestionHandled?.();
          document.getElementById("calendar-event-form")?.scrollIntoView({ behavior: "smooth" });
        }}
      >Edit suggestion</WorkspaceButton>
      <WorkspaceButton
        variant="text"
        icon="close"
        onClick={() => onSuggestionHandled?.()}
      >
        Dismiss
      </WorkspaceButton>
    </div>
  </div>
)}

      {/* Monthly Calendar Panel */}
      <div className="panel monthly-calendar-panel">

        {/* Monthly Calendar Header */}
        <div className="monthly-calendar-header">
          <div>
            <h3>Monthly Calendar</h3>
            <p>View and manage your scheduled events.</p>
          </div>

          <div className="month-navigation">
            <GlidingTabs
              ariaLabel="Calendar view"
              activeId={calendarView}
              onChange={setCalendarView}
              items={["Day", "Week", "Month"].map((mode) => ({ id: mode, label: mode }))}
            />
            <WorkspaceButton icon="calendar" className="calendar-today-button" onClick={() => {
              const now = new Date();
              setSelectedDate(formatDateKey(now));
              setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
            }}>Today</WorkspaceButton>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => changeMonth(-1)}
            >
              ‹
            </button>

            <strong>
              {currentMonth.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </strong>

            <button
              type="button"
              aria-label="Next month"
              onClick={() => changeMonth(1)}
            >
              ›
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        {calendarView === "Month" ? <div className="calendar-grid">

          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
            (day) => (
              <div className="calendar-weekday" key={day}>
                {day}
              </div>
            )
          )}

          {calendarDays.map((day, index) => {
            if (!day) {
              return (
                <div
                  className="calendar-day empty"
                  key={`empty-${index}`}
                />
              );
            }

            const dateKey = formatDateKey(day);

            const hasEvents = events.some(
              (event) => event.date === dateKey
            );

            const isToday = dateKey === todayString;
            const isSelected = dateKey === selectedDate;

            return (
              <button
                type="button"
                key={dateKey}
                className={`calendar-day ${
                  isToday ? "today" : ""
                } ${isSelected ? "selected" : ""}`}
                onClick={() => setSelectedDate(dateKey)}
              >
                <span>{day.getDate()}</span>

                {hasEvents && (
                  <span className="event-dot" />
                )}
              </button>
            );
          })}
        </div> : null}

        {calendarView !== "Month" && <div className="workspace-week">
          {Array.from({ length: calendarView === "Week" ? 7 : 1 }, (_, index) => {
            const day = new Date(selectedDate + "T12:00:00");
            if (calendarView === "Week") day.setDate(day.getDate() - day.getDay() + index);
            const key = formatDateKey(day);
            return <div className="workspace-item" key={key}>
              <button className="button" onClick={() => {
                setSelectedDate(key); setCurrentMonth(new Date(day.getFullYear(), day.getMonth(), 1));
              }}>{day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</button>
              {sortedEvents.filter((event) => event.date === key).map((event) => <button className="workspace-result" key={event.id}
                onClick={() => { setSelectedEventId(event.id); setShowEventDetails(true); }}>{event.time} · {event.title}</button>)}
            </div>;
          })}
        </div>}
        {/* Selected Date Events */}
        <div className="selected-date-events">
         
          <h4>
            Events on{" "}
            {new Date(
              `${selectedDate}T00:00:00`
            ).toLocaleDateString("en-US", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </h4>

          {selectedDayEvents.length === 0 ? (
            <p>No events scheduled for this date.</p>
          ) : (
            selectedDayEvents.map((event) => (
              <div
                className="selected-date-event"
                key={event.id}
              >
                <button
                  type="button"
                  className="selected-event-info"
                  onClick={() => {
                    setSelectedEventId(event.id);
                    setShowEventDetails(true);
                  }}
                >
                  <strong>{event.title}</strong>
                  <span>{event.time}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Event Details Popup */}
      {showEventDetails && selectedEvent && (
        <div
          className="event-modal-overlay"
          onClick={() => setShowEventDetails(false)}
        >
          <div
            className="event-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="event-modal-header">
              <div>
                <span>EVENT DETAILS</span>
                <h3>{selectedEvent.title}</h3>
              </div>

              <button
                type="button"
                onClick={() => setShowEventDetails(false)}
                aria-label="Close event details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="event-modal-details">
              <div>
                <CalendarDays size={19} />

                <span>
                  {new Date(
                    `${selectedEvent.date}T00:00:00`
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </div>

              <div>
                <Clock size={19} />
                <span>{selectedEvent.time}</span>
              </div>

              <div>
                <Bell size={19} />

                <span>
                  {REMINDER_OPTIONS.find(
                    (option) =>
                      option.value ===
                      Number(selectedEvent.reminder ?? 0)
                  )?.label || "No reminder"}
                </span>
              </div>
            </div>

            <div className="event-modal-actions">
              <button
                type="button"
                onClick={() => {
                  handleEdit(selectedEvent);
                  setShowEventDetails(false);
                  setSelectedEventId(null);
                }}
              >
                <Pencil size={16} />
                Edit Event
              </button>

              <HoldToDeleteButton
                label="Hold to delete"
                holdingLabel="Deleting..."
                onDelete={() => handleDelete(selectedEvent.id)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Calendar Overview Statistics */}
      <div className="calendar-stats">

        <div className="calendar-stat-card">
          <div className="calendar-stat-icon">
            <CalendarCheck size={21} />
          </div>

          <div>
            <h3>
              {todayEvents.length.toString().padStart(2, "0")}
            </h3>
            <p>Today's Events</p>
          </div>
        </div>

        <div className="calendar-stat-card">
          <div className="calendar-stat-icon">
            <CalendarClock size={21} />
          </div>

          <div>
            <h3>
              {upcomingEvents.length.toString().padStart(2, "0")}
            </h3>
            <p>Upcoming Events</p>
          </div>
        </div>

        <div className="calendar-stat-card">
          <div className="calendar-stat-icon">
            <Bell size={21} />
          </div>

          <div>
            <h3>
              {activeReminders.length.toString().padStart(2, "0")}
            </h3>
            <p>Active Reminders</p>
          </div>
        </div>

      </div>

      {/* Add / Edit Event Form */}
      <div className="panel calendar-form-panel" id="calendar-event-form">
        <h3>
          {editingId !== null ? (
            <Pencil size={18} />
          ) : (
            <Plus size={18} />
          )}

          {editingId !== null ? "Edit Event" : "Add New Event"}
        </h3>

        <form onSubmit={handleSubmit} noValidate>
          {formError && <p className="inline-error-banner" role="alert">{formError}</p>}

          <label>Event Name</label>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Project meeting with Rahul"
            required
          />

          <label>Date</label>

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />

          <label>Time</label>

          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          />
          {editingId === null && (
            <div style={{ marginTop: "8px", marginBottom: "8px" }}>
              <SquashToggle
                checked={repeat}
                onChange={setRepeat}
                label="Repeat weekly for 8 occurrences"
              />
            </div>
          )}

          {/* Reminder Settings */}
          <div className="reminder-card">
            <div className="reminder-card-heading">
              <div className="reminder-icon">
                <Bell size={19} />
              </div>

              <div className="reminder-info">
                <strong>Event Reminder</strong>
                <span>
                  Get notified before your event starts
                </span>
              </div>
            </div>

            <label htmlFor="event-reminder">
              Remind me
            </label>

            <select
              id="event-reminder"
              className="reminder-select"
              value={reminder}
              onChange={(e) => setReminder(e.target.value)}
            >
              {REMINDER_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            className="button button-primary"
            type="submit"
          >
            {editingId !== null ? (
              <Pencil size={17} />
            ) : (
              <Plus size={17} />
            )}

            {editingId !== null ? "Update Event" : "Add Event"}
          </button>

          {editingId !== null && (
            <button
              className="button"
              type="button"
              onClick={resetForm}
            >
              <X size={17} />
              Cancel Editing
            </button>
          )}

        </form>
      </div>

      {/* Upcoming Events List */}
      <div className="panel calendar-events-panel">
        <h3>All Events</h3>

        <button
          className="button"
          type="button"
          onClick={enableNotifications}
        >
          <Bell size={17} />
          Enable Browser Notifications
        </button>

        {notificationStatus && (
          <p>{notificationStatus}</p>
        )}

        {sortedEvents.length === 0 ? (
          <p>
            No events scheduled yet. Add your first event!
          </p>
        ) : (
          sortedEvents.map((event) => (
            <div
              id={"event-" + event.id}
              className="calendar-event"
              key={event.id}
            >
              <div>
                <strong>{event.title}</strong>

                <p>
                  <CalendarDays size={15} />
                  {event.date}
                  <Clock size={15} />
                  {event.time}
                </p>

                <p>
                  <Bell size={14} />

                  {REMINDER_OPTIONS.find(
                    (option) =>
                      option.value ===
                      Number(event.reminder ?? 0)
                  )?.label || "No reminder"}
                </p>
              </div>

              <div className="calendar-event-actions">
                <button
                  type="button"
                  onClick={() => handleEdit(event)}
                  aria-label="Edit event"
                >
                  <Pencil size={18} />
                </button>

                <HoldToDeleteButton
                  iconOnly
                  ariaLabel="Delete event"
                  onDelete={() => handleDelete(event.id)}
                />
              </div>
            </div>
          ))
        )}
      </div>

    </section>
  );
}
