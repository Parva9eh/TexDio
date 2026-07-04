import CheckmarkBurst from "./CheckmarkBurst.jsx";

export default function StatusMessage({ message }) {
  if (!message) return null;

  return (
    <p className="status-message" role="status" aria-live="polite">
      <CheckmarkBurst show />
      <span>{message}</span>
    </p>
  );
}