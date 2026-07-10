import textIcon from "../assets/icons/text.svg";
import musicIcon from "../assets/icons/music-note.svg";
import InfoTip from "./InfoTip.jsx";

const EXPORTS = [
  {
    id: "text",
    label: "Download text",
    info: "Plain .txt file with your extracted or translated text. Open in any notes app or editor.",
    icon: textIcon,
    primary: false,
  },
  {
    id: "audio",
    label: "Download audio",
    info: "Compressed speech audio (MP3 by default, or WAV if configured). Play offline or import into other apps.",
    icon: musicIcon,
    primary: false,
  },
  {
    id: "srt",
    label: "Download SRT",
    info: "SubRip captions with estimated timings from sentence length (not word-level speech alignment). Use with video players or accessibility tools.",
    icon: null,
    primary: false,
  },
  {
    id: "epub",
    label: "Download EPUB",
    info: "E-book format for e-readers and reading apps. Great for studying or listening workflows.",
    icon: null,
    primary: false,
  },
  {
    id: "all",
    label: "Download all",
    info: "ZIP bundle with text, audio, SRT captions, and EPUB in one download.",
    icon: null,
    primary: true,
  },
];

export default function ExportDownloads({ links }) {
  return (
    <div className="downloads">
      {EXPORTS.map((item) => (
        <div
          key={item.id}
          className={`download-item${item.primary ? " download-item--primary" : ""}`}
        >
          <a
            className={`download-link${item.primary ? " download-link--primary" : ""}`}
            href={links[item.id]}
            download
          >
            {item.icon && <img src={item.icon} alt="" aria-hidden="true" />}
            {item.label}
          </a>
          <InfoTip label={item.label} description={item.info} />
        </div>
      ))}
      <p className="downloads__note" role="note">
        SRT timings are estimated from sentence length, not exact speech timestamps.
      </p>
    </div>
  );
}
