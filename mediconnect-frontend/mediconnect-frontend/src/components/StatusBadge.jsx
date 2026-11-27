export default function StatusBadge({ status }) {
  const value = String(status || "unknown").toLowerCase();
  return <span className={`status-badge status-${value}`}>{value.replaceAll("_", " ")}</span>;
}
