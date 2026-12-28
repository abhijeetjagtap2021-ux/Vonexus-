import os
from datetime import date
from typing import List, Literal, Optional

from flask import Blueprint, jsonify, request
from google import genai
from pydantic import BaseModel

from database import get_all_data, save_log

brain = Blueprint("brain", __name__)


# The exact JSON shape Gemini must return
class Item(BaseModel):
    type: Literal[
        "expense",
        "payment_to_make",
        "money_to_collect",
        "task",
        "event",
        "contact",
    ]
    title: str
    person: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None  # YYYY-MM-DD
    time: Optional[str] = None  # HH:MM (24-hour)
    category: Optional[str] = None  # e.g., Food, Hardware, Travel, Study, General


class Result(BaseModel):
    intent: Literal["LOG", "QUERY"]
    items: List[Item]


@brain.route("/api/understand", methods=["POST"])
def understand():
    data = request.get_json(silent=True) or {}
    text = str(data.get("text", "")).strip()
    should_save = bool(data.get("save", False))

    if not text:
        return jsonify({"error": "text is required"}), 400

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return jsonify({"error": "GEMINI_API_KEY is not configured in Backend/.env"}), 500

    prompt = (
        f"Today is {date.today():%A, %Y-%m-%d}. "
        "You are the parser for VoxNexus, a personal voice ERP.\n"
        "- intent = 'LOG' if the user is telling you facts/notes/expenses/tasks/events/people to save.\n"
        "- intent = 'QUERY' if the user is asking a question about saved data (items must be empty).\n"
        "- Split multi-topic speech into separate items.\n"
        "- Item types:\n"
        "  * 'expense': money already spent (include amount and category).\n"
        "  * 'payment_to_make': money the user owes someone.\n"
        "  * 'money_to_collect': money someone owes the user.\n"
        "  * 'task': something to do/submit/finish.\n"
        "  * 'event': a meeting/class/call with a specific date/time (use YYYY-MM-DD and 24h HH:MM).\n"
        "  * 'contact': a person mentioned without a task/money item (put their name in person and context in title).\n"
        "- Extract only what is actually said. Do not invent amounts, names, or dates.\n"
        f"User said: {text}"
    )

    models_to_try = [
        "gemini-3.8-flash",
        "gemini-3.1-flash-lite",
        "gemini-2.5-flash",
    ]
    result = None
    last_error = None

    client = genai.Client(api_key=api_key)
    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": Result,
                },
            )
            result = response.parsed.model_dump()
            print(f"Gemini succeeded with: {model_name}")
            break
        except Exception as error:
            last_error = error
            print(f"Gemini ({model_name}) failed:", error)

    if result is None:
        return jsonify({"error": f"All Gemini models busy: {last_error}"}), 503

    if should_save and result["intent"] == "LOG":
        saved_info = save_log(text, result["intent"], result["items"])
        result["saved"] = saved_info

    return jsonify(result)


@brain.route("/api/logs", methods=["POST"])
def create_log():
    """Saves a reviewed note from the frontend into SQLite."""
    data = request.get_json(silent=True) or {}
    raw_text = str(data.get("raw", "")).strip()
    intent = str(data.get("intent", "LOG")).strip() or "LOG"
    items = data.get("items", [])

    if not raw_text:
        return jsonify({"error": "raw note text is required"}), 400
    if not isinstance(items, list):
        return jsonify({"error": "items must be a list"}), 400

    saved_info = save_log(raw_text, intent, items)
    return jsonify(saved_info), 201


@brain.route("/api/data", methods=["GET"])
def read_data():
    """Returns everything stored in the 5 SQLite tables."""
    return jsonify(get_all_data())