from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from groq import Groq

load_dotenv()              # reads your .env file
app = Flask(__name__)
CORS(app)
client = Groq()            # picks up GROQ_API_KEY by itself

@app.route("/api/transcribe", methods=["POST"])
def transcribe():
    audio = request.files.get("audio")
    if audio is None:
        return jsonify({"error": "No audio file received"}), 400

    try:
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