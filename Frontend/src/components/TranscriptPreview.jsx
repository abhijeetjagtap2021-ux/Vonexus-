export default function TranscriptPreview({ transcript = "" }) {
  return (
    <div className="transcript-preview">
      <div className="transcript-heading">
        <div>
          <span className="section-kicker">AI TRANSCRIPTION</span>
          <h3>Transcript Preview</h3>
        </div>

        <span className={`transcript-status ${transcript.trim() ? "completed" : ""}`}>
          {transcript.trim() ? "Ready" : "Waiting"}
        </span>
      </div>

      <div className="transcript-content">
        {transcript.trim() ? (
          <p>{transcript}</p>
        ) : (
          <div className="transcript-empty">
            <span>✦</span>
            <p>
              Your spoken words will appear here once speech-to-text
              transcription is connected.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}