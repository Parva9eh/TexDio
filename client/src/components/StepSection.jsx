export default function StepSection({ title, description, active, children }) {
  return (
    <section className={`step-section panel-enter${active ? " step-section--active" : ""}`}>
      <header className="step-section__header">
        <h2 className="step-section__title">{title}</h2>
        {description && (
          <p className="step-section__desc">{description}</p>
        )}
      </header>
      {children}
    </section>
  );
}