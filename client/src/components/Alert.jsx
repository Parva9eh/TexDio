export default function Alert({ variant = "error", message, action }) {
  if (!message) return null;

  return (
    <div
      className={`alert alert-${variant}`}
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      <p className="alert__message">{message}</p>
      {action && (
        <button type="button" className="btn btn-secondary alert__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}