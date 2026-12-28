import os
import re
import sqlite3
from datetime import date, time
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from groq import Groq
from brain import brain
from database import init_db


load_dotenv()              # reads your .env file
app = Flask(__name__)
app.config["DATABASE"] = Path(__file__).with_name("calendar.db")
CORS(app)
app.register_blueprint(brain)            # NEW
init_db()



def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(app.config["DATABASE"])
        g.db.row_factory = sqlite3.Row
        g.db.execute(
            """
            CREATE TABLE IF NOT EXISTS calendar_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                reminder INTEGER NOT NULL DEFAULT 15,
                reminder_sent INTEGER NOT NULL DEFAULT 0
            )
            """
        )
        g.db.commit()
    return g.db


@app.teardown_appcontext
def close_db(_error=None):
    _ = _error
    db = g.pop("db", None)
    if db is not None:
        db.close()


def validate_event(data):
    if not isinstance(data, dict):
        return None, "A JSON event object is required"

    title = data.get("title")
    event_date = data.get("date")
    event_time = data.get("time")
    reminder = data.get("reminder", 15)
    reminder_sent = data.get("reminderSent", False)

    if not isinstance(title, str) or not title.strip():
        return None, "title must be a non-empty string"
    if not isinstance(event_date, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", event_date):
        return None, "date must use YYYY-MM-DD format"
    if not isinstance(event_time, str) or not re.fullmatch(r"\d{2}:\d{2}", event_time):
        return None, "time must use HH:MM format"
    try:
        date.fromisoformat(event_date)
        time.fromisoformat(event_time)
    except ValueError:
        return None, "date or time is invalid"
    if isinstance(reminder, bool) or not isinstance(reminder, int) or reminder < 0:
        return None, "reminder must be a non-negative integer"
    if not isinstance(reminder_sent, bool):
        return None, "reminderSent must be a boolean"

    return {
        "title": title.strip(),
        "date": event_date,
        "time": event_time,
        "reminder": reminder,
        "reminderSent": reminder_sent,
    }, None


def serialize_event(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "date": row["date"],
        "time": row["time"],
        "reminder": row["reminder"],
        "reminderSent": bool(row["reminder_sent"]),
    }


@app.route("/api/calendar/events", methods=["GET"])
def get_calendar_events():
    rows = get_db().execute(
        "SELECT * FROM calendar_events ORDER BY date, time, id"
    ).fetchall()
    return jsonify([serialize_event(row) for row in rows])


@app.route("/api/calendar/events", methods=["POST"])
def create_calendar_event():
    event, error = validate_event(request.get_json(silent=True))
    if error or event is None:
        return jsonify({"error": error}), 400

    db = get_db()
    cursor = db.execute(
        """
        INSERT INTO calendar_events (title, date, time, reminder, reminder_sent)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            event["title"],
            event["date"],
            event["time"],
            event["reminder"],
            event["reminderSent"],
        ),
    )
    db.commit()
    row = db.execute(
        "SELECT * FROM calendar_events WHERE id = ?", (cursor.lastrowid,)
    ).fetchone()
    return jsonify(serialize_event(row)), 201


@app.route("/api/calendar/events/<int:event_id>", methods=["PUT"])
def update_calendar_event(event_id):
    event, error = validate_event(request.get_json(silent=True))
    if error or event is None:
        return jsonify({"error": error}), 400

    db = get_db()
    cursor = db.execute(
        """
        UPDATE calendar_events
        SET title = ?, date = ?, time = ?, reminder = ?, reminder_sent = ?
        WHERE id = ?
        """,
        (
            event["title"],
            event["date"],
            event["time"],
            event["reminder"],
            event["reminderSent"],
            event_id,
        ),
    )
    db.commit()
    if cursor.rowcount == 0:
        return jsonify({"error": "Calendar event not found"}), 404
    row = db.execute(
        "SELECT * FROM calendar_events WHERE id = ?", (event_id,)
    ).fetchone()
    return jsonify(serialize_event(row))


@app.route("/api/calendar/events/<int:event_id>", methods=["DELETE"])
def delete_calendar_event(event_id):
    db = get_db()
    cursor = db.execute(
        "DELETE FROM calendar_events WHERE id = ?", (event_id,)
    )
    db.commit()
    if cursor.rowcount == 0:
        return jsonify({"error": "Calendar event not found"}), 404
    return "", 204


@app.route("/api/transcribe", methods=["POST"])
def transcribe():
    audio = request.files.get("audio")
    if audio is None:
        return jsonify({"error": "No audio file received"}), 400

    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return jsonify({"error": "GROQ_API_KEY is not configured"}), 500

    try:
        client = Groq(api_key=api_key)
        result = client.audio.transcriptions.create(
            file=(audio.filename, audio.read()),
            model="whisper-large-v3-turbo",
        )
    except Exception as error:
        print("Groq error:", error)
        return jsonify({"error": "Transcription failed"}), 500

    return jsonify({"transcript": result.text})

if __name__ == "__main__":
    app.run(debug=True)

