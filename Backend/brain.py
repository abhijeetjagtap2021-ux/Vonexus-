import os
from datetime import date
from typing import List, Literal, Optional

from flask import Blueprint, jsonify, request
from google import genai
from pydantic import BaseModel

brain = Blueprint("brain", __name__)

# The shape Gemini must reply in
class Item(BaseModel):
    type: Literal["expense", "payment_to_make", "money_to_collect", "task", "event"]
    title: str
    person: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None  # YYYY-MM-DD

class Result(BaseModel):
    intent: Literal["LOG", "QUERY"]
    items: List[Item]

@brain.route("/api/understand", methods=["POST"])
def understand():
    data = request.get_json(silent=True) or {}
    text = str(data.get("text", "")).strip()
    if not text:
        return jsonify({"error": "text is required"}), 400

    prompt = (
        f"Today is {date.today():%A, %Y-%m-%d}. "
        "LOG means the user is telling you something to save. "
        "QUERY means the user is asking about saved data (items is then empty). "
        "Extract only what is actually said.\n"
        f"User said: {text}"
    )

    try:
        client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=prompt,
            config={"response_mime_type": "application/json", "response_schema": Result},
        )
        return jsonify(response.parsed.model_dump())
    except Exception as error:
        print("Gemini error:", error)
        return jsonify({"error": "Could not understand the text"}), 500