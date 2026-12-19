export default function StatusBadge({ status, children }) {
  const normalized = String(status || "pending").toLowerCase();
  const tone = normalized === "completed" || normalized === "paid" ? "success" :
    normalized === "overdue" ? "danger" : normalized === "open" || normalized === "pending" ? "warning" : "neutral";
  return <span className={`status-pill status-pill-${tone}`}><span aria-hidden="true" />{children || status}</span>;
}
