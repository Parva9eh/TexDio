const CASES = [
  {
    title: "Classroom",
    desc: "Turn textbook pages into readable text and audio for study sessions.",
  },
  {
    title: "Accessibility",
    desc: "Make printed materials easier to read and hear for everyone.",
  },
  {
    title: "Language learning",
    desc: "Translate extracted text and hear natural pronunciation.",
  },
  {
    title: "On the go",
    desc: "Listen to captured text anywhere with downloadable audio.",
  },
];

export default function UseCases() {
  return (
    <section className="use-cases" aria-labelledby="use-cases-title">
      <h2 id="use-cases-title" className="section-title">
        Who it's for
      </h2>
      <div className="use-cases__grid">
        {CASES.map((item) => (
          <article key={item.title} className="use-cases__card">
            <h3>{item.title}</h3>
            <p>{item.desc}</p>
          </article>
        ))}
      </div>
    </section>
  );
}