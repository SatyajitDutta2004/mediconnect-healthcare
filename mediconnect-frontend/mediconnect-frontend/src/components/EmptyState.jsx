import { FileQuestion } from "lucide-react";

export default function EmptyState({ title = "Nothing here yet", text = "New information will appear here when available." }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><FileQuestion size={25} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
