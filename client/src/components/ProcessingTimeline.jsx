const STEPS = [
  { id: "upload", label: "Uploading" },
  { id: "read", label: "Reading text" },
  { id: "detect", label: "Detecting language" },
];

export default function ProcessingTimeline({ phase = "upload" }) {
  const phaseIndex = STEPS.findIndex((s) => s.id === phase);

  return (
    <ol className="processing-timeline" aria-label="Processing steps">
      {STEPS.map((step, index) => {
        const isDone = index < phaseIndex;
        const isActive = index === phaseIndex;

        return (
          <li
            key={step.id}
            className={`processing-timeline__step${isDone ? " done" : ""}${isActive ? " active" : ""}`}
          >
            <span className="processing-timeline__dot" aria-hidden="true" />
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}