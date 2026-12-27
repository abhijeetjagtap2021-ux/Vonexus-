import { useEffect, useState } from "react";
import WorkspaceButton from "./WorkspaceButton";
import { SkeletonHandoff } from "./Interactions";

export default function TranscriptPreview({ transcript = "", onUse, status, onRetry }) {
  const [text, setText] = useState(transcript);
  useEffect(() => setText(transcript), [transcript]);
  const isTranscribing = Boolean(status && /sending audio|transcrib/i.test(status) && !text.trim());
  return <div className="transcript-preview">
    <div className="transcript-heading"><div><span className="section-kicker">VOICE TRANSCRIPTION</span>
      <h3>Transcript preview</h3></div><span className="transcript-status">{isTranscribing ? "Processing" : text.trim() ? "Ready" : "Waiting"}</span></div>
    <SkeletonHandoff loading={isTranscribing} variant="transcript">
      {text ? <div className="workspace-section">
        <label>Edit transcript<textarea value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="workspace-row">
          <WorkspaceButton variant="primary" icon="check" disabled={!text.trim()} onClick={() => onUse(text, false)}>Use transcript</WorkspaceButton>
          <WorkspaceButton icon="add" disabled={!text.trim()} onClick={() => onUse(text, true)}>Append to note</WorkspaceButton>
        </div>
      </div> : <p>{status || "Record audio to create a transcript."}</p>}
    </SkeletonHandoff>
    {onRetry && <WorkspaceButton variant="text" icon="retry" onClick={onRetry}>Retry transcription</WorkspaceButton>}
  </div>;
}
