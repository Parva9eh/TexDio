export default function Stepper({ steps, currentStep, onStepClick }) {
  const progress =
    steps.length > 1 ? (currentStep / (steps.length - 1)) * 100 : 0;

  return (
    <nav className="stepper" aria-label="Progress">
      <div className="stepper__track" aria-hidden="true">
        <div
          className="stepper__progress"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="stepper__steps">
        {steps.map((s) => {
          const isDone = currentStep > s.id;
          const isActive = currentStep === s.id;
          const isClickable = onStepClick && !isActive;

          return (
            <button
              key={s.id}
              type="button"
              className={`step ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
              onClick={isClickable ? () => onStepClick(s.id) : undefined}
              disabled={!isClickable}
              aria-current={isActive ? "step" : undefined}
            >
              <span className="step__icon" aria-hidden="true">
                <img src={s.icon} alt="" />
              </span>
              <span className="step__label">{s.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}