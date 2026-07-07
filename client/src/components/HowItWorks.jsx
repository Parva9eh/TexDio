import uploadIcon from "../assets/icons/upload.svg";
import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";

const STEPS = [
  {
    icon: uploadIcon,
    title: "Add your content",
    desc: "Upload an image to extract text, or paste text directly.",
  },
  {
    icon: textIcon,
    title: "Review & edit text",
    desc: "Correct the text, pick an output language, and preview voices.",
  },
  {
    icon: musicIcon,
    title: "Generate audio",
    desc: "Preview a voice with a short sample, then generate full audio when ready.",
  },
];

export default function HowItWorks() {
  return (
    <section className="how-it-works" aria-labelledby="how-it-works-title">
      <h2 id="how-it-works-title" className="section-title">
        How it works
      </h2>
      <ol className="how-it-works__list">
        {STEPS.map((step, index) => (
          <li key={step.title} className="how-it-works__item">
            <span className="how-it-works__number">{index + 1}</span>
            <span className="how-it-works__icon" aria-hidden="true">
              <img src={step.icon} alt="" />
            </span>
            <h3>{step.title}</h3>
            <p>{step.desc}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
