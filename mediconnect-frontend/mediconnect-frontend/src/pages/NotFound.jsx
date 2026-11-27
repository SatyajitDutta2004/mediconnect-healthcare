import { Link } from "react-router-dom";
export default function NotFound() {
  return <div className="not-found"><span className="eyebrow">404 · PAGE NOT FOUND</span><h1>We can't find that page.</h1><p>The page may have moved or the link may be incorrect.</p><Link className="btn btn-primary" to="/dashboard">Back to dashboard</Link></div>;
}
