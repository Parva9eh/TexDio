import heroImage from "../assets/images/TexDio.jpg";

export default function Hero({ productMode = "texdio" }) {
  const texligent = productMode === "texligent";
  return (
    <section className="hero" aria-label={texligent ? "Texligent overview" : "TexDio overview"}>
      <img
        src={heroImage}
        alt=""
        className="hero__image"
        loading="eager"
        fetchpriority="high"
      />
      <div className="hero__overlay">
        <p className="hero__tagline">
          {texligent
            ? "Plain language for confusing letters"
            : "Turn images into text and audio"}
        </p>
        <p className="hero__desc">
          {texligent
            ? "Photograph a tax notice, bill, or lease and tap Clarify. Deadlines and amounts stay in the letter's own words."
            : "Upload a photo of printed text — get editable text and natural speech for accessibility, learning, and listening on the go."}
        </p>
      </div>
    </section>
  );
}
