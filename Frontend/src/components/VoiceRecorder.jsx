import { useEffect, useRef, useState } from "react";
import { HoldToDeleteButton } from "./Interactions";

export default function VoiceRecorder({ onRecordingComplete }) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioURL, setAudioURL] = useState("");
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioURL) URL.revokeObjectURL(audioURL);
    };
  }, [audioURL]);

  async function startRecording() {
    try {
      setError("");
      setDuration(0);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        const url = URL.createObjectURL(audioBlob);
        setAudioURL(url);
        onRecordingComplete?.(audioBlob);

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      recorder.start();
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setDuration((previous) => previous + 1);
      }, 1000);
    } catch (err) {
      setError("Microphone access is blocked or unavailable. Allow microphone permission in your browser settings, or type your note above instead.");
      console.error(err);
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
      clearInterval(timerRef.current);
      setIsRecording(false);
    }
  }

  function clearRecording() {
    if (audioURL) URL.revokeObjectURL(audioURL);
    setAudioURL("");
    setDuration(0);
  }

  const formattedDuration = `${String(Math.floor(duration / 60)).padStart(2, "0")}:${String(duration % 60).padStart(2, "0")}`;

  return (
    <div className="voice-recorder">
      <div className="recording-stage">
        <div className={`recording-orb ${isRecording ? "active" : ""}`}>
          <span className="recording-orb-inner">🎙️</span>
        </div>

        <div className="recording-copy">
          <h3>{isRecording ? "Listening to you..." : "Voice capture"}</h3>
          <p>
            {isRecording
              ? "Speak naturally. Your recording is in progress."
              : "Record a thought and let VoxNexus organise it."}
          </p>
        </div>

        <div className="recording-duration">{formattedDuration}</div>
      </div>

      <div className="recording-controls">
        {!isRecording ? (
          <button
            type="button"
            className="record-button"
            onClick={startRecording}
          >
            <span>●</span> Start recording
          </button>
        ) : (
          <button
            type="button"
            className="record-button stop"
            onClick={stopRecording}
          >
            <span>■</span> Stop recording
          </button>
        )}

        {isRecording && (
          <span className="recording-live">
            <span className="live-dot" /> Recording live
          </span>
        )}
      </div>

      {error && <p className="inline-error-banner" role="alert">{error}</p>}

      {audioURL && (
        <div className="audio-preview-card">
          <div className="audio-preview-heading">
            <div>
              <strong>Recording ready</strong>
              <p>Your audio has been captured successfully.</p>
            </div>
            <span className="audio-ready-icon">✓</span>
          </div>

          <audio controls src={audioURL} />

          <HoldToDeleteButton
            onDelete={clearRecording}
            label="Hold to delete recording"
            holdingLabel="Keep holding..."
            className="delete-recording-hold"
          />
        </div>
      )}
    </div>
  );
}