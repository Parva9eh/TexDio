import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";
import uploadIcon from "../assets/icons/upload.svg";

const FEATURES = [
  { icon: uploadIcon, label: "Extract text", shortLabel: "Extract" },
  { icon: textIcon, label: "Translate & edit", shortLabel: "Translate" },
  { icon: musicIcon, label: "Listen anywhere", shortLabel: "Listen" },
];

export default function FeatureStrip() {
  return (
    <section className="feature-strip" aria-label="What TexDio does">
      <ul className="feature-strip__list">
        {FEATURES.map((feature) => (
          <li key={feature.label} className="feature-strip__item">
            <img src={feature.icon} alt="" aria-hidden="true" />
            <span className="feature-strip__label feature-strip__label--short">
              {feature.shortLabel}
            </span>
            <span className="feature-strip__label feature-strip__label--long">
              {feature.label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
