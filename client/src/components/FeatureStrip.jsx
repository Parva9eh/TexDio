import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";
import uploadIcon from "../assets/icons/upload.svg";

const FEATURES = [
  { icon: uploadIcon, label: "Extract text" },
  { icon: textIcon, label: "Edit & translate" },
  { icon: musicIcon, label: "Listen anywhere" },
];

export default function FeatureStrip() {
  return (
    <section className="feature-strip" aria-label="What TexDio does">
      <ul className="feature-strip__list">
        {FEATURES.map((feature) => (
          <li key={feature.label} className="feature-strip__item">
            <img src={feature.icon} alt="" aria-hidden="true" />
            <span>{feature.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}