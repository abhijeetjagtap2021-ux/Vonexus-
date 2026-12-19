import WorkspaceButton from "./WorkspaceButton";

export default function EmptyState({ title, detail, actionLabel, actionIcon = "add", onAction }) {
  return <div className="empty-state empty-state-illustrated">
    <svg className="empty-illustration" viewBox="0 0 96 68" fill="none" aria-hidden="true">
      <ellipse cx="48" cy="60" rx="32" ry="5" fill="currentColor" opacity=".12" />
      <rect x="24" y="12" width="40" height="42" rx="7" transform="rotate(-9 24 12)" fill="var(--empty-back)" stroke="currentColor" strokeWidth="1.5" />
      <rect x="32" y="8" width="38" height="46" rx="7" fill="var(--surface)" stroke="currentColor" strokeWidth="1.5" />
      <path d="M41 23h19M41 30h19M41 37h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".65" />
      <path d="m75 13 1.5 4.5L81 19l-4.5 1.5L75 25l-1.5-4.5L69 19l4.5-1.5L75 13Z" fill="currentColor" />
    </svg>
    <strong>{title}</strong><p>{detail}</p>
    {onAction && <WorkspaceButton icon={actionIcon} onClick={onAction}>{actionLabel || "New note"}</WorkspaceButton>}
  </div>;
}
