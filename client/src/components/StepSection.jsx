export default function StepSection({ title, description, children }) {
  return (
    <section className="step-section panel-enter">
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