/**
 * Crisp miniature SVG preview picture for each workspace page header.
 */
const PAGE_META = {
  dashboard: { label: "Overview preview", badge: "OVERVIEW" },
  capture: { label: "Capture preview", badge: "VOICE & TEXT" },
  tasks: { label: "Tasks preview", badge: "PRIORITIES" },
  ledger: { label: "Ledger preview", badge: "FINANCE" },
  dispatch: { label: "Dispatch preview", badge: "ACTIONS" },
  calendar: { label: "Calendar preview", badge: "SCHEDULE" },
  memory: { label: "Memory preview", badge: "KNOWLEDGE" },
  insights: { label: "Insights preview", badge: "ANALYTICS" },
  settings: { label: "Workspace backup preview", badge: "BACKUP" },
};

export default function PagePreview({ view }) {
  const meta = PAGE_META[view] || PAGE_META.dashboard;

  return (
    <figure className="page-preview-card" aria-label={meta.label}>
      <svg className="page-preview-svg" viewBox="0 0 132 76" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="130" height="74" rx="11" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.5" />
        <rect x="1" y="1" width="130" height="16" rx="11" fill="var(--surface-soft)" />
        <circle cx="12" cy="9" r="2.2" fill="var(--gray-400)" />
        <circle cx="20" cy="9" r="2.2" fill="var(--gray-400)" />
        <circle cx="28" cy="9" r="2.2" fill="var(--gray-400)" />
        <rect x="44" y="6.5" width="46" height="5" rx="2.5" fill="var(--gray-300)" />

        {view === "dashboard" && (
          <>
            <rect x="10" y="24" width="34" height="20" rx="5" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="49" y="24" width="34" height="20" rx="5" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="88" y="24" width="34" height="20" rx="5" fill="var(--primary-light)" stroke="var(--primary)" />
            <rect x="10" y="50" width="112" height="16" rx="5" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="16" y="56" width="54" height="4" rx="2" fill="var(--primary)" />
          </>
        )}

        {view === "capture" && (
          <>
            <rect x="10" y="24" width="76" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="16" y="31" width="48" height="4" rx="2" fill="var(--gray-400)" />
            <rect x="16" y="39" width="60" height="4" rx="2" fill="var(--gray-300)" />
            <rect x="52" y="52" width="28" height="9" rx="4.5" fill="var(--primary)" />
            <circle cx="106" cy="45" r="14" fill="var(--primary-light)" stroke="var(--primary)" />
            <path d="M106 39v8M102 45a4 4 0 0 0 8 0M106 49v3" stroke="var(--primary-dark)" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}

        {view === "tasks" && (
          <>
            {[24, 39, 54].map((y, idx) => (
              <g key={y}>
                <rect x="10" y={y} width="112" height="11" rx="4" fill="var(--surface-soft)" stroke="var(--border)" />
                <circle cx="18" cy={y + 5.5} r="3" fill={idx === 0 ? "var(--primary)" : "var(--gray-400)"} />
                <rect x="26" y={y + 3.5} width={idx === 1 ? "64" : "50"} height="4" rx="2" fill="var(--gray-500)" />
              </g>
            ))}
          </>
        )}

        {view === "ledger" && (
          <>
            <rect x="10" y="24" width="52" height="18" rx="5" fill="var(--primary-light)" stroke="var(--primary)" />
            <rect x="68" y="24" width="54" height="18" rx="5" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="10" y="48" width="112" height="18" rx="5" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="16" y="54" width="38" height="5" rx="2.5" fill="var(--primary)" />
            <rect x="88" y="54" width="26" height="5" rx="2.5" fill="var(--gray-500)" />
          </>
        )}

        {view === "dispatch" && (
          <>
            <rect x="10" y="24" width="66" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="16" y="31" width="40" height="4" rx="2" fill="var(--primary)" />
            <rect x="16" y="39" width="52" height="4" rx="2" fill="var(--gray-400)" />
            <rect x="16" y="50" width="32" height="9" rx="4.5" fill="var(--primary)" />
            <rect x="82" y="24" width="40" height="42" rx="6" fill="var(--primary-light)" stroke="var(--primary)" />
            <path d="M90 36h24M90 44h18M90 52h22" stroke="var(--primary-dark)" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {view === "calendar" && (
          <>
            {[0, 1, 2, 3].map((c) =>
              [0, 1, 2].map((r) => (
                <rect
                  key={`${c}-${r}`}
                  x={12 + c * 28}
                  y={24 + r * 14}
                  width="22"
                  height="10"
                  rx="3"
                  fill={c === 2 && r === 1 ? "var(--primary)" : "var(--surface-soft)"}
                  stroke={c === 2 && r === 1 ? "var(--primary-dark)" : "var(--border)"}
                />
              ))
            )}
          </>
        )}

        {view === "memory" && (
          <>
            <rect x="10" y="24" width="112" height="14" rx="7" fill="var(--surface-soft)" stroke="var(--primary)" />
            <circle cx="20" cy="31" r="3.5" stroke="var(--primary-dark)" strokeWidth="1.5" />
            <rect x="28" y="29" width="56" height="4" rx="2" fill="var(--gray-500)" />
            <rect x="10" y="43" width="112" height="23" rx="6" fill="var(--primary-light)" stroke="var(--border)" />
            <rect x="16" y="50" width="84" height="4" rx="2" fill="var(--primary-dark)" />
            <rect x="16" y="57" width="60" height="3.5" rx="1.75" fill="var(--gray-500)" />
          </>
        )}

        {view === "insights" && (
          <>
            <rect x="10" y="24" width="112" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)" />
            <rect x="20" y="46" width="12" height="14" rx="3" fill="var(--gray-300)" />
            <rect x="38" y="38" width="12" height="22" rx="3" fill="var(--primary-light)" stroke="var(--primary)" />
            <rect x="56" y="32" width="12" height="28" rx="3" fill="var(--primary)" />
            <rect x="74" y="42" width="12" height="18" rx="3" fill="var(--gray-400)" />
            <rect x="92" y="29" width="12" height="31" rx="3" fill="var(--primary-dark)" />
          </>
        )}

        {view === "settings" && (
          <>
            <rect x="10" y="24" width="112" height="42" rx="6" fill="var(--surface-soft)" stroke="var(--border)" />
            <circle cx="32" cy="45" r="11" fill="var(--primary-light)" stroke="var(--primary)" />
            <path d="M32 39v9m-4-3 4 4 4-4" stroke="var(--primary-dark)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="52" y="38" width="56" height="5" rx="2.5" fill="var(--gray-500)" />
            <rect x="52" y="47" width="40" height="4" rx="2" fill="var(--gray-400)" />
          </>
        )}
      </svg>
      <figcaption className="page-preview-caption">{meta.badge}</figcaption>
    </figure>
  );
}
