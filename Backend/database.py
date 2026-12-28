import sqlite3
from datetime import datetime
from pathlib import Path

# Saves the database file inside the project's Database/ folder
DB_PATH = Path(__file__).resolve().parent.parent / "Database" / "voxnexus.db"


def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # lets us read columns by name
    return conn


def init_db():
    """Creates the 5 VoxNexus SQLite tables if they don't exist yet."""
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                raw_text TEXT NOT NULL,
                intent TEXT NOT NULL DEFAULT 'LOG',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                log_id INTEGER,
                title TEXT NOT NULL,
                due_date TEXT,
                person TEXT,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TEXT NOT NULL,
                FOREIGN KEY (log_id) REFERENCES logs(id)
            );

            CREATE TABLE IF NOT EXISTS finance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                log_id INTEGER,
                kind TEXT NOT NULL,
                title TEXT NOT NULL,
                person TEXT,
                amount REAL NOT NULL,
                category TEXT NOT NULL DEFAULT 'General',
                event_date TEXT,
                status TEXT NOT NULL DEFAULT 'recorded',
                created_at TEXT NOT NULL,
                FOREIGN KEY (log_id) REFERENCES logs(id)
            );

            CREATE TABLE IF NOT EXISTS contacts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                detail TEXT NOT NULL DEFAULT '',
                last_seen TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS team (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                log_id INTEGER,
                member_name TEXT NOT NULL,
                task_title TEXT NOT NULL,
                due_date TEXT,
                status TEXT NOT NULL DEFAULT 'assigned',
                created_at TEXT NOT NULL,
                FOREIGN KEY (log_id) REFERENCES logs(id)
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


def _upsert_contact(conn, name, detail, timestamp):
    """Adds a person if new, or updates their detail if already saved."""
    clean_name = name.strip()
    if not clean_name:
        return False

    existing = conn.execute(
        "SELECT id, detail FROM contacts WHERE LOWER(name) = LOWER(?)",
        (clean_name,),
    ).fetchone()

    if existing:
        old_detail = existing["detail"] or ""
        new_detail = (
            old_detail
            if not detail or detail in old_detail
            else f"{old_detail} · {detail}".strip(" ·")
        )
        conn.execute(
            "UPDATE contacts SET detail = ?, last_seen = ? WHERE id = ?",
            (new_detail, timestamp, existing["id"]),
        )
        return False

    conn.execute(
        "INSERT INTO contacts (name, detail, last_seen) VALUES (?, ?, ?)",
        (clean_name, detail.strip(), timestamp),
    )
    return True


def save_log(raw_text, intent, items):
    """Saves one note and all its extracted items into SQLite."""
    now = datetime.now().isoformat(timespec="seconds")
    counts = {"tasks": 0, "finance": 0, "contacts": 0}

    conn = get_connection()
    try:
        cursor = conn.execute(
            "INSERT INTO logs (raw_text, intent, created_at) VALUES (?, ?, ?)",
            (raw_text.strip(), intent, now),
        )
        log_id = cursor.lastrowid

        for item in items or []:
            item_type = item.get("type", "")
            title = str(item.get("title") or "").strip()
            person = str(item.get("person") or "").strip() or None
            amount = item.get("amount")
            item_date = str(item.get("date") or "").strip() or None
            category = str(item.get("category") or "General").strip() or "General"

            if item_type == "task" and title:
                conn.execute(
                    """
                    INSERT INTO tasks (log_id, title, due_date, person, status, created_at)
                    VALUES (?, ?, ?, ?, 'open', ?)
                    """,
                    (log_id, title, item_date, person, now),
                )
                counts["tasks"] += 1
                if person and _upsert_contact(conn, person, f"Task: {title}", now):
                    counts["contacts"] += 1

            elif item_type in ("expense", "payment_to_make", "money_to_collect"):
                try:
                    numeric_amount = float(amount)
                except (TypeError, ValueError):
                    numeric_amount = 0

                if numeric_amount > 0:
                    status = "paid" if item_type == "expense" else "pending"
                    conn.execute(
                        """
                        INSERT INTO finance
                        (log_id, kind, title, person, amount, category, event_date, status, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            log_id,
                            item_type,
                            title or "Transaction",
                            person,
                            numeric_amount,
                            category,
                            item_date,
                            status,
                            now,
                        ),
                    )
                    counts["finance"] += 1
                    if person:
                        label = (
                            f"Owes ₹{numeric_amount:g} for {title}"
                            if item_type == "money_to_collect"
                            else f"Pay ₹{numeric_amount:g} for {title}"
                            if item_type == "payment_to_make"
                            else title
                        )
                        if _upsert_contact(conn, person, label, now):
                            counts["contacts"] += 1

            elif item_type == "contact" and person:
                if _upsert_contact(conn, person, title or "Mentioned in a note", now):
                    counts["contacts"] += 1

            elif item_type == "event" and person:
                if _upsert_contact(conn, person, f"Event: {title}", now):
                    counts["contacts"] += 1

        conn.commit()
        return {"log_id": log_id, "saved": counts}
    finally:
        conn.close()


def get_all_data():
    """Returns all rows from all 5 tables so you can inspect them easily."""
    conn = get_connection()
    try:
        tables = ("logs", "tasks", "finance", "contacts", "team")
        return {
            table: [
                dict(row)
                for row in conn.execute(
                    f"SELECT * FROM {table} ORDER BY id DESC"
                ).fetchall()
            ]
            for table in tables
        }
    finally:
        conn.close()