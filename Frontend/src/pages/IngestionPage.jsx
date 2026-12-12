import { useState } from "react";
import VoiceRecorder from "../components/VoiceRecorder";
import TranscriptPreview from "../components/TranscriptPreview";

export default function IngestionPage() {
  const [audioBlob, setAudioBlob] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState("Ready to record");

  function handleRecordingComplete(blob) {
    setAudioBlob(blob);
    setTranscript("");
    setStatus("Recording completed successfully!");
  }

  function handleSubmit() {
    if (!audioBlob) {
      setStatus("Please record your voice first.");
      return;
    }

    setStatus("Recording is ready for AI transcription.");

    // Backend integration will be added
    // when your teammate provides the API endpoint.
  }

  return (
    <div className="ingestion-page">
      <h1>VoxNexus Capture</h1>

      <p>
        Speak naturally. VoxNexus will help organize
        your tasks, events and personal information.
      </p>

      <VoiceRecorder
        onRecordingComplete={handleRecordingComplete}
      />

      {audioBlob && (
        <button onClick={handleSubmit}>
          Submit Recording
        </button>
      )}

      <p>{status}</p>

      <TranscriptPreview transcript={transcript} />
    </div>
  );
}