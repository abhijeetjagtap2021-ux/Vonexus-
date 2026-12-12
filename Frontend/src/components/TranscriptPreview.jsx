export default function TranscriptPreview({ transcript = "" }) {
  return (
    <div className="transcript-preview">
      <h2>Transcript Preview</h2>

      {transcript.trim() ? (
        <p>{transcript}</p>
      ) : (
        <p>
          Your voice transcript will appear here
          once speech-to-text is connected.
        </p>
      )}
    </div>
  );
}