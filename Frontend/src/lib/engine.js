const STOP = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'who',
  'was', 'were', 'did', 'how', 'much', 'what', 'when', 'about', 'then', 'back',
  'have', 'had', 'met', 'meet',
])

export const SAMPLE_NOTE =
  'Met Prof. Raikwar, he said submit the FF180 draft by Friday 4 PM, and I need to collect ₹150 from Shivam for the printout.'

const SEED_INPUTS = [
  {
    raw: 'Met Rohan from final year ENTC. He suggested using ESP32 with MQTT for the IoT prototype. Spent ₹420 on sensors.',
    createdAt: '2026-10-26T18:10:00',
  },
  {
    raw: 'Quiet week. Spent ₹160 on food delivery Monday, ₹150 on food Wednesday, and ₹150 on food Friday.',
    createdAt: '2026-11-14T21:00:00',
    weekKind: 'normal',
  },
  {
    raw: 'Exam week. Spent ₹480 on food delivery Monday, ₹460 on food Wednesday, and ₹460 on food Friday while revising.',
    createdAt: '2026-11-27T22:30:00',
    weekKind: 'exam',
  },
]

export function isStoredState(value) {
  return Boolean(
    value &&
    typeof value === 'object' &&
    Array.isArray(value.notes) &&
    value.notes.every((note) =>
      note &&
      typeof note === 'object' &&
      typeof note.id === 'string' &&
      typeof note.raw === 'string' &&
      typeof note.createdAt === 'string' &&
      typeof note.summary === 'string' &&
      Array.isArray(note.people) &&
      note.people.every((person) =>
        person &&
        typeof person.name === 'string' &&
        typeof person.detail === 'string'
      ) &&
      Array.isArray(note.expenses) &&
      note.expenses.every((expense) =>
        expense &&
        typeof expense.amount === 'number' &&
        typeof expense.description === 'string' &&
        typeof expense.category === 'string'
      ) &&
      Array.isArray(note.receivables) &&
      note.receivables.every((item) =>
        item &&
        typeof item.person === 'string' &&
        typeof item.amount === 'number' &&
        typeof item.reason === 'string'
      ) &&
      Array.isArray(note.tasks) &&
      note.tasks.every((task) =>
        task &&
        typeof task.title === 'string' &&
        typeof task.due === 'string' &&
        typeof task.status === 'string'
      ) &&
      Array.isArray(note.actions) &&
      note.actions.every((action) =>
        action &&
        typeof action.id === 'string' &&
        typeof action.kind === 'string' &&
        typeof action.title === 'string' &&
        typeof action.detail === 'string' &&
        typeof action.payload === 'string'
      )
    ) &&
    Array.isArray(value.report) &&
    value.report.every((line) => typeof line === 'string') &&
    value.sent &&
    typeof value.sent === 'object' &&
    !Array.isArray(value.sent) &&
    (
      value.transactions === undefined ||
      (
        Array.isArray(value.transactions) &&
        value.transactions.every((transaction) =>
          transaction &&
          typeof transaction.id === 'string' &&
          (transaction.type === 'income' || transaction.type === 'expense') &&
          typeof transaction.amount === 'number' &&
          Number.isFinite(transaction.amount) &&
          transaction.amount > 0 &&
          typeof transaction.description === 'string' &&
          typeof transaction.category === 'string' &&
          typeof transaction.date === 'string'
        )
      )
    )
  )
}

export function loadState() {
  try {
    const saved = localStorage.getItem('vonexus-state-v1')
    if (saved) {
      const parsed = JSON.parse(saved)
      if (isStoredState(parsed)) {
  return {
    ...parsed,
    transactions: parsed.transactions || [],
  }
}
    }
  } catch {
    /* use seed */
  }
 return {
  notes: SEED_INPUTS.map((item) => parseNote(item.raw, item.createdAt, item.weekKind)),
  report: [],
  sent: {},
  transactions: [],
}
}

export function saveState(state) {
  try {
    localStorage.setItem('vonexus-state-v1', JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

function money(value) {
  return Number(String(value).replace(/,/g, ''))
}

function titleCaseName(name) {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function addPerson(people, name, detail) {
  const clean = titleCaseName(name.replace(/^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s*/i, ''))
  if (!clean || clean.length < 2) return
  const existing = people.find((person) => person.name.toLowerCase() === clean.toLowerCase())
  if (existing) {
    if (detail && !existing.detail.includes(detail)) existing.detail = `${existing.detail} ${detail}`.trim()
    return
  }
  people.push({ name: clean, detail })
}

function categoryFor(description, weekKind) {
  const text = description.toLowerCase()
  if (/food|lunch|dinner|delivery|cafe/.test(text)) return weekKind === 'exam' ? 'Food · exam week' : 'Food'
  if (/sensor|esp|hardware|print/.test(text)) return 'Hardware'
  return 'General'
}

export function parseNote(raw, createdAt = new Date().toISOString(), weekKind = 'live') {
  const text = raw.trim()
  const people = []
  const expenses = []
  const receivables = []
  const tasks = []

  for (const match of text.matchAll(/\b(?:[Mm]et|[Ss]poke with|[Cc]alled)\s+(?:(?:Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g)) {
    addPerson(people, match[1], 'Mentioned in a voice note')
  }

  const rohan = people.find((person) => person.name.toLowerCase() === 'rohan')
  if (rohan && /final year/i.test(text) && /entc/i.test(text)) rohan.detail = 'Final Year ENTC'
  if (rohan && /esp32|mqtt|iot|sensor/i.test(text)) {
    rohan.detail = rohan.detail.includes('ENTC') ? 'Final Year ENTC · IoT sensors' : 'IoT sensors'
  }

  for (const match of text.matchAll(/collect\s+₹\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s+from\s+([A-Z][a-z]+)(?:\s+for\s+([^,.]+))?/gi)) {
    const person = titleCaseName(match[2])
    const reason = (match[3] || 'pending amount').trim()
    receivables.push({ person, amount: money(match[1]), reason })
    addPerson(people, person, `Owes ₹${money(match[1])} for ${reason}`)
  }

  for (const match of text.matchAll(/₹\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s+on\s+([^,.]+)/gi)) {
    const description = match[2].trim()
    if (/^from\b/i.test(description)) continue
    expenses.push({
      amount: money(match[1]),
      description,
      category: categoryFor(description, weekKind),
    })
  }

  const taskLine = text.match(/\b((?:submit|finish|complete|prepare|send|draft)\b[^,.]*)/i)
  if (taskLine) {
    const due = taskLine[1].match(/\bby\s+([^,]+)$/i)
    tasks.push({
      title: taskLine[1].replace(/\s+by\s+.+$/i, '').trim(),
      due: due ? due[1].trim() : 'This week',
      status: 'open',
    })
  }

  const actions = []
  const id = `${createdAt}-${text.slice(0, 24)}`

  for (const task of tasks) {
    const friday = /friday/i.test(task.due)
    actions.push({
      id: `${id}-calendar`,
      kind: 'Calendar',
      title: friday ? 'Hold Thursday 8:00 PM' : 'Hold time for this task',
      detail: friday
        ? 'The draft is due Friday 4 PM, so the evening before is blocked for two hours.'
        : `Task: ${task.title}`,
      payload: friday
        ? 'Google Calendar (demo)\nFinish FF180 draft\nThursday 8:00–10:00 PM'
        : `Google Calendar (demo)\n${task.title}\n${task.due}`,
    })
  }

  for (const item of receivables) {
    actions.push({
      id: `${id}-upi-${item.person}`,
      kind: 'UPI message',
      title: `Draft a ₹${item.amount} note for ${item.person}`,
      detail: 'Sample payment link only. VoxNexus does not send it.',
      payload: `Hi ${item.person}, a reminder for ₹${item.amount} for ${item.reason}.\nupi://pay?pa=demo@okdemo&pn=${encodeURIComponent(item.person)}&am=${item.amount}&cu=INR&tn=${encodeURIComponent(item.reason)}`,
    })
  }

  actions.push({
    id: `${id}-doc`,
    kind: 'Progress report',
    title: 'Append today’s project update',
    detail: 'Adds a paragraph to the semester progress draft on this device.',
    payload: text,
  })

  const suggestion = text.match(/suggested\s+([^.]*)/i)

  return {
    id,
    raw: text,
    createdAt,
    weekKind,
    summary: text.length > 160 ? `${text.slice(0, 157)}…` : text,
    suggestion: suggestion ? suggestion[1].trim() : '',
    people,
    expenses,
    receivables,
    tasks,
    actions,
  }
}

export function searchMemory(notes, query) {
  const cleaned = query.trim().toLowerCase()
  if (!cleaned) return { answer: '', matches: [] }

  const terms = cleaned.split(/[^a-z0-9₹]+/).filter((word) => word.length > 2 && !STOP.has(word))
  const scored = notes
    .map((note) => {
      const haystack = [
        note.raw,
        note.people.map((person) => `${person.name} ${person.detail}`).join(' '),
        note.expenses.map((expense) => `${expense.description} ${expense.amount} ${expense.category}`).join(' '),
        note.tasks.map((task) => task.title).join(' '),
        note.createdAt,
      ]
        .join(' ')
        .toLowerCase()
      const month = new Date(note.createdAt).toLocaleString('en-IN', { month: 'long' }).toLowerCase()
      let score = terms.reduce((total, term) => total + (haystack.includes(term) || month.includes(term) ? 1 : 0), 0)
      if (/october|oct/.test(cleaned) && month === 'october') score += 2
      if (/iot|sensor|mqtt|esp/.test(cleaned) && /iot|sensor|mqtt|esp/.test(haystack)) score += 2
      return { note, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  if (scored.length === 0) {
    return { answer: 'Nothing in the log matches that yet.', matches: [] }
  }

  const best = scored[0].note
  const when = formatDay(best.createdAt)
  const person = best.people[0]
  const spent = best.expenses.reduce((total, expense) => total + expense.amount, 0)
  const parts = []
  if (person) {
    parts.push(`On ${when}, the note mentions ${person.name}${person.detail ? ` (${person.detail})` : ''}.`)
    if (best.suggestion) parts.push(`The note records this suggestion: ${best.suggestion}.`)
  } else {
    parts.push(`On ${when}: ${best.summary}`)
  }
  if (spent > 0) parts.push(`That note records ₹${spent} spent.`)
  const owed = best.receivables[0]
  if (owed) parts.push(`${owed.person} still has ₹${owed.amount} open for ${owed.reason}.`)

  return {
    answer: parts.join(' '),
    matches: scored.slice(0, 4).map((item) => item.note),
  }
}

export function buildInsights(notes, now = new Date()) {
  const food = notes.flatMap((note) =>
    note.expenses
      .filter((expense) => expense.category.startsWith('Food'))
      .map((expense) => ({ ...expense, weekKind: note.weekKind })),
  )
  const exam = food.filter((expense) => expense.weekKind === 'exam').reduce((total, expense) => total + expense.amount, 0)
  const normal = food.filter((expense) => expense.weekKind === 'normal').reduce((total, expense) => total + expense.amount, 0)
  const ratio = normal > 0 ? exam / normal : 0

  const people = new Map()
  for (const note of notes) {
    for (const person of note.people) {
      const key = person.name.toLowerCase()
      const seen = new Date(note.createdAt)
      const current = people.get(key)
      if (!current || seen > current.lastSeen) {
        people.set(key, { ...person, lastSeen: seen })
      }
    }
  }

  const stale = [...people.values()]
    .map((person) => ({
      ...person,
      days: Math.floor((now - person.lastSeen) / 86400000),
    }))
    .filter((person) => person.days >= 30)
    .sort((a, b) => b.days - a.days)

  const byCategory = new Map()
  for (const note of notes) {
    for (const expense of note.expenses) {
      byCategory.set(expense.category, (byCategory.get(expense.category) || 0) + expense.amount)
    }
  }
  const categories = [...byCategory.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)

  const weekStart = startOfWeek(now)
  const thisWeek = notes.filter((note) => new Date(note.createdAt) >= weekStart)
  const spentThisWeek = thisWeek
    .flatMap((note) => note.expenses)
    .reduce((total, expense) => total + expense.amount, 0)
  const openTasks = notes.flatMap((note) => note.tasks).filter((task) => task.status === 'open')

  return {
    exam,
    normal,
    ratio,
    stale,
    categories,
    maxCategory: categories[0]?.amount || 1,
    thisWeek,
    spentThisWeek,
    openTasks,
    totalSpent: notes.flatMap((note) => note.expenses).reduce((total, expense) => total + expense.amount, 0),
  }
}

export function formatDay(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatClock(value) {
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function startOfWeek(date) {
  const copy = new Date(date)
  const day = copy.getDay()
  const mondayOffset = day === 0 ? 6 : day - 1
  copy.setHours(0, 0, 0, 0)
  copy.setDate(copy.getDate() - mondayOffset)
  return copy
}

export function nextSundayLabel(now = new Date()) {
  const copy = new Date(now)
  const day = copy.getDay()
  const delta = day === 0 ? 0 : 7 - day
  copy.setDate(copy.getDate() + delta)
  const when = copy.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
  return `${when}, 9:00 PM`
}
// Detect a meeting or appointment from a captured note.
export function parseCalendarSuggestion(raw, now = new Date()) {
  const text = raw.trim();

  const eventIntent =
    /\b(meeting|meet|appointment|interview|call|class|lecture|presentation|session|visit|event)\b/i;

  if (!eventIntent.test(text)) return null;

  // Detect the event time.
  const timeMatch = text.match(
    /\b(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(?:at\s*)?([01]?\d|2[0-3]):([0-5]\d)\b/i
  );

  if (!timeMatch) return null;

  let hours;
  let minutes;

  if (timeMatch[1]) {
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2] || 0);

    const period = timeMatch[3]?.toLowerCase();

    if (period === "pm" && hours !== 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;
  } else {
    hours = Number(timeMatch[4]);
    minutes = Number(timeMatch[5]);
  }

  if (hours > 23 || minutes > 59) return null;

  const time = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  // Detect the event date.
  const eventDate = new Date(now);
  eventDate.setSeconds(0, 0);

  let dateFound = false;

  if (/\bday after tomorrow\b/i.test(text)) {
    eventDate.setDate(eventDate.getDate() + 2);
    dateFound = true;
  } else if (/\btomorrow\b/i.test(text)) {
    eventDate.setDate(eventDate.getDate() + 1);
    dateFound = true;
  } else if (/\btoday\b/i.test(text)) {
    dateFound = true;
  } else {
    const weekdays = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    const weekdayMatch = text.match(
      /\b(?:on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i
    );

    if (weekdayMatch) {
      const targetDay = weekdays.indexOf(weekdayMatch[1].toLowerCase());
      let difference = (targetDay - eventDate.getDay() + 7) % 7;

      if (difference === 0) difference = 7;

      eventDate.setDate(eventDate.getDate() + difference);
      dateFound = true;
    }
  }

  if (!dateFound) return null;

  const date = [
    eventDate.getFullYear(),
    String(eventDate.getMonth() + 1).padStart(2, "0"),
    String(eventDate.getDate()).padStart(2, "0"),
  ].join("-");

  const eventDateTime = new Date(`${date}T${time}`);

  if (eventDateTime.getTime() <= now.getTime()) return null;

  // Remove the date and time from the original text to create the title.
  let title = text
    .replace(/\bday after tomorrow\b/gi, "")
    .replace(/\btomorrow\b/gi, "")
    .replace(/\btoday\b/gi, "")
    .replace(
      /\b(?:on\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi,
      ""
    )
    .replace(timeMatch[0], "")
    .replace(/\b(at|on)\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.-]+|[\s,.-]+$/g, "")
    .trim();

  if (!title) title = "New event";

  return {
    title,
    date,
    time,
    reminder: 15,
  };
}
