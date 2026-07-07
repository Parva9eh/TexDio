import heroImage from "../assets/images/TexDio.jpg";

export default function Hero() {
  return (
    <section className="hero" aria-label="TexDio overview">
      <img
        src={heroImage}
        alt=""
        className="hero__image"
        loading="eager"
        fetchpriority="high"
      />
      <div className="hero__overlay">
        <p className="hero__tagline">Turn images into text and audio</p>
        <p className="hero__desc">
          Upload a photo of printed text — get editable text and natural speech
          for accessibility, learning, and listening on the go.
        </p>
      </div>
    </section>
  );
}
