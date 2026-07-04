export default function CheckmarkBurst({ show }) {
  if (!show) return null;

  return (
    <span className="checkmark-burst" aria-hidden="true">
      ✓
    </span>
  );
}