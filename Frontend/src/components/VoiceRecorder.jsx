import { useState, useRef, useEffect } from "react";

export default function VoiceRecorder({ onRecordingComplete }) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioURL, setAudioURL] = useState("");
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startTimeRef = useRef(null);

  useEffect(() => {
    if (!isRecording) return;

    const interval = setInterval(() => {
      if (startTimeRef.current) {
        setDuration(
          Math.floor((Date.now() - startTimeRef.current) / 1000)
        );
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (audioURL) URL.revokeObjectURL(audioURL);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [audioURL]);

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }

  async function startRecording() {
    try {
      setError("");
      setDuration(0);

      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        setError("Audio recording is not supported in this browser.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
      chunksRef.current = [];

      if (audioURL) {
        URL.revokeObjectURL(audioURL);
        setAudioURL("");
      }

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
      startTimeRef.current = Date.now();
      setIsRecording(true);
    } catch (err) {
      setError("Microphone access denied or unavailable.");
      console.error("Recording error:", err);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }

  function clearRecording() {
    if (audioURL) {
      URL.revokeObjectURL(audioURL);
    }

    setAudioURL("");
    setDuration(0);
    setError("");
  }

  return (
    <section className="voice-recorder">
      <div className="voice-recorder-heading">
        <div>
          <span className="voice-eyebrow">VOICE INPUT</span>
          <h2>Voice Capture</h2>
          <p>Turn your thoughts into organized notes with AI.</p>
        </div>

        <div className="voice-ai-tag">
          <span className="voice-ai-dot" />
          AI POWERED
        </div>
      </div>

      <div className={`recording-stage ${isRecording ? "recording-active" : ""}`}>
        <div className="recording-orbit">
          <div className="recording-orbit-inner">
            <span className="recording-mic-icon">🎙️</span>
          </div>
        </div>

        <div className="recording-stage-copy">
          <h3>
            {isRecording
              ? "Listening to you..."
              : audioURL
              ? "Recording ready"
              : "Ready when you are"}
          </h3>

          <p>
            {isRecording
              ? "Speak naturally. Your recording is in progress."
              : audioURL
              ? "Your audio has been captured successfully."
              : "Tap the button below and start speaking."}
          </p>
        </div>

        <div className="recording-timer">
          <span className={`timer-dot ${isRecording ? "timer-dot-active" : ""}`} />
          {formatTime(duration)}
        </div>

        <div className="voice-waveform" aria-hidden="true">
          {Array.from({ length: 29 }).map((_, index) => (
            <span
              key={index}
              style={{
                "--bar-height": `${12 + ((index * 17) % 28)}px`,
                "--bar-delay": `${(index % 8) * 0.08}s`,
              }}
            />
          ))}
        </div>

        <button
          type="button"
          className={`record-button ${isRecording ? "record-button-stop" : ""}`}
          onClick={isRecording ? stopRecording : startRecording}
        >
          <span className="record-button-icon">
            {isRecording ? "■" : "🎙"}
          </span>
          {isRecording ? "Stop Recording" : "Start Recording"}
        </button>

        <span className="recording-hint">
          {isRecording
            ? "Select stop when you have finished speaking"
            : "Microphone access is required to record audio"}
        </span>
      </div>

      {error && (
        <div className="voice-error" role="alert">
          <span>!</span>
          {error}
        </div>
      )}

      {audioURL && (
        <div className="audio-preview-card">
          <div className="audio-preview-heading">
            <div className="audio-preview-icon">♫</div>

            <div className="audio-preview-copy">
              <strong>Recording Preview</strong>
              <span>Your audio is ready to process</span>
            </div>

            <span className="audio-ready-label">READY</span>
          </div>

          <audio
            className="voice-audio-player"
            controls
            src={audioURL}
          />

          <button
            type="button"
            className="delete-recording-button"
            onClick={clearRecording}
          >
            <span>×</span>
            Delete Recording
          </button>
        </div>
      )}
    </section>
  );
}