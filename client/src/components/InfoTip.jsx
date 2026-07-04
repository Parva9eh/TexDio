export default function InfoTip({ label, description }) {
  return (
    <span className="info-tip">
      <button
        type="button"
        className="info-tip__btn"
        aria-label={`About ${label}`}
        title={description}
      >
        i
      </button>
      <span className="info-tip__tooltip" role="tooltip">
        {description}
      </span>
    </span>
  );
}