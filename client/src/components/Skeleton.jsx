export default function Skeleton({ lines = 3 }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skeleton__line"
          style={{ width: `${90 - i * 12}%` }}
        />
      ))}
    </div>
  );
}