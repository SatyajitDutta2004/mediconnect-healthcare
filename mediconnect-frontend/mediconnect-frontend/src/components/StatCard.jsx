import { ArrowUpRight } from "lucide-react";

export default function StatCard({ label, value, helper, icon: Icon, tone = "teal" }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>{Icon && <Icon size={21} />}</div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value ?? "—"}</strong>
        <small>{helper || "Updated just now"}</small>
      </div>
      <ArrowUpRight className="stat-arrow" size={17} />
    </article>
  );
}
