from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route("/api/transcribe", methods=["POST"])
def transcribe():
    audio = request.files.get("audio")
    if audio is None:
        return jsonify({"error": "No audio file received"}), 400

    size = len(audio.read())
    return jsonify({"transcript": f"Got {audio.filename}, {size} bytes"})

if __name__ == "__main__":
    app.run(debug=True)